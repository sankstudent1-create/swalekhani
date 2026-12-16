/**
 * ssrf.ts — server-only SSRF guards shared by sheet-import,
 * send-campaign profile images and SMTP host validation.
 *
 * A hostname is only accepted when EVERY address it resolves to is a
 * public unicast address. Private, loopback, link-local (incl. the
 * 169.254.169.254 cloud-metadata address), CGNAT, benchmarking,
 * documentation (TEST-NET), multicast and reserved ranges are all
 * rejected, in IPv4, IPv6 and IPv4-mapped/compatible IPv6 forms.
 * Residual risk (accepted, documented at call sites): DNS rebinding
 * between this check and the actual connect.
 */
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true; // malformed — fail closed
  }
  const [a, b, c] = parts;
  return (
    a === 0 || // 0.0.0.0/8 "this host"
    a === 10 || // private
    a === 127 || // loopback
    (a === 169 && b === 254) || // link-local + cloud metadata
    (a === 172 && b >= 16 && b <= 31) || // private
    (a === 192 && b === 0 && c === 0) || // 192.0.0.0/24 IETF special registry
    (a === 192 && b === 0 && c === 2) || // TEST-NET-1 192.0.2.0/24
    (a === 192 && b === 88 && c === 99) || // 6to4 relay (deprecated)
    (a === 192 && b === 168) || // private
    (a === 198 && (b === 18 || b === 19)) || // 198.18.0.0/15 benchmarking
    (a === 198 && b === 51 && c === 100) || // TEST-NET-2
    (a === 203 && b === 0 && c === 113) || // TEST-NET-3
    (a === 100 && b >= 64 && b <= 127) || // CGNAT 100.64.0.0/10
    a >= 224 // multicast 224/4 + reserved 240/4 (incl. broadcast)
  );
}

/** Expand an IPv6 address to its 8 hextets, or null when malformed. */
function expandIpv6(ip: string): number[] | null {
  let s = ip.toLowerCase().split('%')[0]; // drop zone id
  // Embedded dotted IPv4 tail (::ffff:127.0.0.1) → two hextets.
  const v4 = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    const [a, b, c, d] = v4[1].split('.').map(Number);
    if ([a, b, c, d].some((n) => n > 255)) return null;
    s = `${s.slice(0, s.length - v4[1].length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const parse = (part: string): number[] | null => {
    if (!part) return [];
    const out: number[] = [];
    for (const h of part.split(':')) {
      if (!/^[0-9a-f]{1,4}$/.test(h)) return null;
      out.push(parseInt(h, 16));
    }
    return out;
  };
  const head = parse(halves[0]);
  const tail = halves.length === 2 ? parse(halves[1]) : [];
  if (!head || !tail) return null;
  if (halves.length === 1) return head.length === 8 ? head : null;
  const missing = 8 - head.length - tail.length;
  if (missing < 1) return null;
  return [...head, ...Array(missing).fill(0), ...tail];
}

function isPrivateIpv6(ip: string): boolean {
  const h = expandIpv6(ip);
  if (!h) return true; // malformed — fail closed
  const [a, b, c, d, e, f, g, i] = h;
  if (h.every((x) => x === 0)) return true; // :: unspecified
  if (a === 0 && b === 0 && c === 0 && d === 0 && e === 0 && f === 0 && g === 0 && i === 1) {
    return true; // ::1 loopback
  }
  // IPv4-mapped ::ffff:a.b.c.d and IPv4-compatible ::a.b.c.d —
  // judge by the embedded IPv4 address.
  if (a === 0 && b === 0 && c === 0 && d === 0 && e === 0 && (f === 0xffff || f === 0)) {
    return isPrivateIpv4(`${g >> 8}.${g & 0xff}.${i >> 8}.${i & 0xff}`);
  }
  if ((a & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((a & 0xfe00) === 0xfc00) return true; // fc00::/7 unique-local
  if ((a & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  if (a === 0x2001 && b === 0x0db8) return true; // 2001:db8::/32 documentation
  if (a === 0x0100 && b === 0 && c === 0 && d === 0) return true; // 100::/64 discard
  // NAT64 64:ff9b::/96 and 64:ff9b:1::/48 embed an IPv4 address.
  if (a === 0x0064 && b === 0xff9b) {
    return isPrivateIpv4(`${g >> 8}.${g & 0xff}.${i >> 8}.${i & 0xff}`);
  }
  return false;
}

export function isPrivateIp(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) return isPrivateIpv4(ip);
  if (kind === 6) return isPrivateIpv6(ip);
  return true; // not an IP at all — fail closed
}

const PRIVATE_MSG = 'That address points to a private/local network and cannot be used.';

/** Reject localhost-style names and any hostname resolving (even
 *  partly) to a non-public address. Throws a user-facing Error. */
export async function assertPublicHost(hostname: string): Promise<void> {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan') ||
    host.endsWith('.home') ||
    host.endsWith('.corp') ||
    !host.includes('.')
  ) {
    throw new Error(PRIVATE_MSG);
  }
  if (isIP(host)) {
    if (isPrivateIp(host)) throw new Error(PRIVATE_MSG);
    return;
  }
  let addresses: { address: string }[];
  try {
    addresses = await lookup(host, { all: true });
  } catch {
    throw new Error(`Could not find the host "${host}". Check it and try again.`);
  }
  if (!addresses.length || addresses.some((a) => isPrivateIp(a.address))) {
    throw new Error(PRIVATE_MSG);
  }
}

/** Validate an http/https URL for server-side fetching: scheme,
 *  no embedded credentials, standard ports only, public host. */
export async function assertPublicUrl(
  raw: string,
  opts: { httpsOnly?: boolean } = {},
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('That does not look like a valid link.');
  }
  const schemes = opts.httpsOnly ? ['https:'] : ['http:', 'https:'];
  if (!schemes.includes(url.protocol)) {
    throw new Error(
      opts.httpsOnly ? 'Only https links are supported.' : 'Only http/https links are supported.',
    );
  }
  if (url.username || url.password) {
    throw new Error('Links with a username/password inside are not supported.');
  }
  if (url.port && url.port !== '80' && url.port !== '443') {
    throw new Error('Only standard web ports (80/443) are supported.');
  }
  await assertPublicHost(url.hostname);
  return url;
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/**
 * Validate a profile image value (logo / header / footer /
 * signature) before it is interpolated into email HTML or handed
 * to the PDF renderer (which would otherwise fetch arbitrary URLs
 * server-side). Accepts an embedded raster image up to ~2 MB, or an
 * https URL on a public host. Returns the value unchanged, or ''
 * when empty; throws a user-facing Error otherwise.
 */
export async function validateProfileImageUrl(
  value: string | undefined | null,
  label: string,
): Promise<string> {
  const v = (value || '').trim();
  if (!v) return '';
  const data = v.match(/^data:image\/(png|jpeg|webp);base64,([a-z0-9+/=\s]+)$/i);
  if (data) {
    const bytes = Math.floor((data[2].replace(/\s/g, '').length * 3) / 4);
    if (bytes > MAX_IMAGE_BYTES) {
      throw new Error(`The ${label} image is larger than 2 MB. Please use a smaller image.`);
    }
    return v;
  }
  if (v.startsWith('data:')) {
    throw new Error(`The ${label} image format is not supported. Use a PNG, JPG or WebP image.`);
  }
  try {
    await assertPublicUrl(v, { httpsOnly: true });
  } catch {
    throw new Error(
      `The ${label} image must be an uploaded PNG/JPG/WebP image or an https link on a public website.`,
    );
  }
  return v;
}

/** SMTP ports a dashboard credential may use. */
export const ALLOWED_SMTP_PORTS = new Set([25, 465, 587, 2525]);

/** Validate an SMTP host+port before saving or connecting:
 *  public host only (no localhost/private/metadata), common
 *  SMTP ports only. Throws a user-facing Error. */
export async function assertSmtpHost(host: string, port: number): Promise<void> {
  const h = (host || '').trim();
  if (!h || /[\s/@:]/.test(h.replace(/^\[|\]$/g, '')) && !isIP(h.replace(/^\[|\]$/g, ''))) {
    throw new Error('Enter a valid SMTP host, for example smtp.gmail.com.');
  }
  if (!ALLOWED_SMTP_PORTS.has(port)) {
    throw new Error('SMTP port must be one of 25, 465, 587 or 2525.');
  }
  await assertPublicHost(h.replace(/^\[|\]$/g, ''));
}
