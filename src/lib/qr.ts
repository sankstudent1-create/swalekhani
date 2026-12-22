/** Minimal QR Code encoder (byte mode, error-correction level M,
 *  versions 1–10) — enough for notice share URLs (~213 bytes max).
 *  No QR library exists in package.json, so this implements the
 *  ISO/IEC 18004 construction directly: Reed–Solomon over GF(256),
 *  block interleaving, mask evaluation by the four penalty rules.
 *  Output is a module matrix (true = dark) WITHOUT quiet zone;
 *  renderers add the 4-module quiet zone. */

const ECC_M: { ecPerBlock: number; groups: [number, number][] }[] = [
  // [version-1] -> EC codewords per block, [numBlocks, dataCwPerBlock] groups
  { ecPerBlock: 10, groups: [[1, 16]] },
  { ecPerBlock: 16, groups: [[1, 28]] },
  { ecPerBlock: 26, groups: [[1, 44]] },
  { ecPerBlock: 18, groups: [[2, 32]] },
  { ecPerBlock: 24, groups: [[2, 43]] },
  { ecPerBlock: 16, groups: [[4, 27]] },
  { ecPerBlock: 18, groups: [[4, 31]] },
  { ecPerBlock: 22, groups: [[2, 38], [2, 39]] },
  { ecPerBlock: 22, groups: [[3, 36], [2, 37]] },
  { ecPerBlock: 26, groups: [[4, 43], [1, 44]] },
];
const ALIGN_CENTERS: number[][] = [
  [], [6, 18], [6, 22], [6, 26], [6, 30],
  [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
];
const REMAINDER_BITS = [0, 7, 7, 7, 7, 7, 0, 0, 0, 0];

/* GF(256) with primitive polynomial x^8+x^4+x^3+x^2+1 (0x11D), generator 2 */
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}
const gfMul = (a: number, b: number) =>
  a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];

function reedSolomonDivisor(degree: number): number[] {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gfMul(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = gfMul(root, 2);
  }
  return result;
}

function reedSolomonRemainder(data: number[], divisor: number[]): number[] {
  const result = new Array<number>(divisor.length).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift()!;
    result.push(0);
    divisor.forEach((coef, i) => { result[i] ^= gfMul(coef, factor); });
  }
  return result;
}

class BitBuffer {
  bits: number[] = [];
  append(value: number, length: number) {
    for (let i = length - 1; i >= 0; i--) this.bits.push((value >>> i) & 1);
  }
}

function dataCodewords(bytes: number[], version: number): number[] {
  const spec = ECC_M[version - 1];
  const capacityCw = spec.groups.reduce((s, [n, d]) => s + n * d, 0);
  const bb = new BitBuffer();
  bb.append(0b0100, 4); // byte mode
  bb.append(bytes.length, version >= 10 ? 16 : 8);
  bytes.forEach((b) => bb.append(b, 8));
  const capacityBits = capacityCw * 8;
  bb.append(0, Math.min(4, capacityBits - bb.bits.length));
  bb.append(0, (8 - (bb.bits.length % 8)) % 8);
  for (let pad = 0xec; bb.bits.length < capacityBits; pad ^= 0xec ^ 0x11) {
    bb.append(pad, 8);
  }
  const out: number[] = [];
  for (let i = 0; i < bb.bits.length; i += 8) {
    out.push(bb.bits.slice(i, i + 8).reduce((v, bit) => (v << 1) | bit, 0));
  }
  return out;
}

function interleaveWithEcc(data: number[], version: number): number[] {
  const spec = ECC_M[version - 1];
  const divisor = reedSolomonDivisor(spec.ecPerBlock);
  const blocks: number[][] = [];
  let offset = 0;
  for (const [count, len] of spec.groups) {
    for (let i = 0; i < count; i++) {
      const block = data.slice(offset, offset + len);
      offset += len;
      blocks.push([...block, ...reedSolomonRemainder(block, divisor)]);
    }
  }
  const out: number[] = [];
  const maxDataLen = Math.max(...blocks.map((b) => b.length - spec.ecPerBlock));
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of blocks) {
      if (i < block.length - spec.ecPerBlock) out.push(block[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const block of blocks) out.push(block[block.length - spec.ecPerBlock + i]);
  }
  return out;
}

type Grid = (boolean | null)[][];

function baseGrid(version: number): { grid: Grid; size: number } {
  const size = version * 4 + 17;
  const grid: Grid = Array.from({ length: size }, () => new Array(size).fill(null));
  const set = (x: number, y: number, v: boolean) => {
    if (x >= 0 && x < size && y >= 0 && y < size) grid[y][x] = v;
  };
  // Timing patterns
  for (let i = 0; i < size; i++) {
    set(i, 6, i % 2 === 0);
    set(6, i, i % 2 === 0);
  }
  // Finder patterns with separators
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, dist !== 2 && dist !== 4);
      }
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  // Alignment patterns
  const centers = ALIGN_CENTERS[version - 1];
  for (const cy of centers) {
    for (const cx of centers) {
      if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) ||
          (cx === size - 7 && cy === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }
  // Reserve format information (drawn after mask choice)
  for (let i = 0; i < 9; i++) {
    if (grid[8][i] === null) grid[8][i] = false;
    if (grid[i][8] === null) grid[i][8] = false;
  }
  for (let i = 0; i < 8; i++) {
    grid[8][size - 1 - i] = false;
    grid[size - 1 - i][8] = false;
  }
  grid[size - 8][8] = true; // dark module
  // Version information (versions >= 7)
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = ((bits >>> i) & 1) !== 0;
      grid[Math.floor(i / 3)][size - 11 + (i % 3)] = bit;
      grid[size - 11 + (i % 3)][Math.floor(i / 3)] = bit;
    }
  }
  return { grid, size };
}

const MASK_FNS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function drawFormatBits(grid: Grid, mask: number) {
  const size = grid.length;
  const data = mask; // EC level M indicator bits = 00
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const bits = ((data << 10) | rem) ^ 0x5412;
  const get = (i: number) => ((bits >>> i) & 1) !== 0;
  // grid[y][x]; format bits wrap the top-left finder, second copy
  // splits along the bottom and right finders.
  for (let i = 0; i <= 5; i++) grid[i][8] = get(i);
  grid[7][8] = get(6);
  grid[8][8] = get(7);
  grid[8][7] = get(8);
  for (let i = 9; i < 15; i++) grid[8][14 - i] = get(i);
  for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = get(i);
  for (let i = 8; i < 15; i++) grid[size - 15 + i][8] = get(i);
  grid[size - 8][8] = true;
}

function penaltyScore(m: boolean[][]): number {
  const size = m.length;
  let score = 0;
  const evaluateRuns = (line: boolean[]) => {
    let runColor = line[0];
    let runLen = 1;
    for (let i = 1; i <= size; i++) {
      if (i < size && line[i] === runColor) { runLen++; continue; }
      if (runLen >= 5) score += runLen - 2; // rule 1: 3 + (len-5)
      if (i < size) { runColor = line[i]; runLen = 1; }
    }
  };
  for (let y = 0; y < size; y++) evaluateRuns(m[y]);
  for (let x = 0; x < size; x++) evaluateRuns(m.map((row) => row[x]));
  // Rule 3 exact pattern scan
  const patA = [true, false, true, true, true, false, true, false, false, false, false];
  const patB = [false, false, false, false, true, false, true, true, true, false, true];
  const matches = (line: boolean[], i: number, pat: boolean[]) =>
    pat.every((v, k) => line[i + k] === v);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x + 11 <= size; x++) {
      if (matches(m[y], x, patA) || matches(m[y], x, patB)) score += 40;
      const col = m.map((row) => row[x]);
      if (matches(col, y, patA) || matches(col, y, patB)) score += 40;
    }
  }
  // Rule 2: 2x2 same-colour blocks
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) {
        score += 3;
      }
    }
  }
  // Rule 4: dark-module proportion
  const dark = m.flat().filter(Boolean).length;
  const percent = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

/** Encode text (UTF-8) as a QR matrix. Throws if longer than
 *  version 10-M byte capacity (213 bytes). */
export function qrMatrix(text: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text));
  let version = 0;
  for (let v = 1; v <= 10; v++) {
    const capCw = ECC_M[v - 1].groups.reduce((s, [n, d]) => s + n * d, 0);
    const headerBits = 4 + (v >= 10 ? 16 : 8);
    if (headerBits + bytes.length * 8 <= capCw * 8) { version = v; break; }
  }
  if (!version) throw new Error('Text too long for QR code (max 213 bytes).');
  const codewords = interleaveWithEcc(dataCodewords(bytes, version), version);
  const bits: number[] = [];
  codewords.forEach((cw) => {
    for (let i = 7; i >= 0; i--) bits.push((cw >>> i) & 1);
  });
  for (let i = 0; i < REMAINDER_BITS[version - 1]; i++) bits.push(0);

  let best: boolean[][] | null = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const { grid, size } = baseGrid(version);
    let idx = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (grid[y][x] === null && idx < bits.length) {
            grid[y][x] = (bits[idx++] === 1) !== MASK_FNS[mask](x, y);
          }
        }
      }
    }
    const filled = grid.map((row) => row.map((c) => c === true));
    drawFormatBits(filled as Grid, mask);
    const score = penaltyScore(filled);
    if (score < bestScore) { bestScore = score; best = filled; }
  }
  return best!;
}

/** Standalone SVG string for the QR (with quiet zone). */
export function qrSvg(text: string, opts?: { dark?: string; light?: string }): string {
  const m = qrMatrix(text);
  const n = m.length;
  const quiet = 4;
  const total = n + quiet * 2;
  let d = '';
  m.forEach((row, y) => row.forEach((cell, x) => {
    if (cell) d += `M${x + quiet},${y + quiet}h1v1h-1z`;
  }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" role="img" aria-label="QR code"><rect width="${total}" height="${total}" fill="${opts?.light ?? '#ffffff'}"/><path d="${d}" fill="${opts?.dark ?? '#1c1917'}"/></svg>`;
}
