/**
 * sanitize-html.ts — allowlist sanitizer for pasted letterhead
 * header/footer HTML (dashboard profiles).
 *
 * Uses the `sanitize-html` package (htmlparser2-based, pure JS).
 * The previous isomorphic-dompurify pulled jsdom into every API
 * route importing dashboard/server.ts; jsdom fails to load in
 * Vercel serverless functions, which made /api/super-admin (and
 * sibling dashboard APIs) return 500 HTML instead of JSON.
 * sanitize-html loads identically in browser and serverless.
 *
 * Strict allowlist tuned for letterheads: safe structural tags,
 * safe attributes, safe CSS properties only. Scripts, iframes,
 * forms, <base>, SVG, buttons, event handlers, javascript:/data:
 * URLs (except embedded raster images) and position:fixed
 * overlays are all stripped. Applied at save time (profiles page)
 * and at every render (dashboard preview + email HTML), so rows
 * saved before this fix are neutralised on display too.
 */
import sanitizeHtml from 'sanitize-html';

const ALLOWED_TAGS = [
  'div', 'p', 'span', 'img', 'table', 'thead', 'tbody', 'tfoot',
  'tr', 'td', 'th', 'a', 'b', 'strong', 'i', 'em', 'u', 's',
  'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'small', 'sub', 'sup', 'font', 'blockquote',
];

const ALLOWED_ATTR = [
  'style', 'href', 'title', 'target', 'rel',
  'src', 'alt', 'width', 'height',
  'align', 'valign', 'colspan', 'rowspan',
  'cellpadding', 'cellspacing', 'border', 'bgcolor',
  'color', 'size', 'face',
];

/** CSS properties a letterhead may use. Everything else (position,
 *  z-index, top/left, transform, cursor, content, …) is dropped, so
 *  pasted HTML cannot overlay the dashboard or the email. */
const SAFE_CSS_PROPS = new Set([
  'color', 'background', 'background-color',
  'font-family', 'font-size', 'font-weight', 'font-style',
  'font-variant', 'letter-spacing', 'line-height',
  'text-align', 'text-decoration', 'text-decoration-color',
  'text-transform', 'text-indent', 'white-space', 'word-break',
  'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
  'border-width', 'border-style', 'border-color', 'border-radius',
  'border-collapse', 'border-spacing',
  'width', 'height', 'max-width', 'max-height', 'min-width', 'min-height',
  'display', 'flex-direction', 'flex-wrap', 'align-items',
  'justify-content', 'gap', 'flex', 'flex-shrink', 'flex-grow',
  'vertical-align', 'object-fit', 'list-style', 'list-style-type',
]);

const SAFE_DISPLAY = new Set([
  'block', 'inline', 'inline-block', 'flex', 'inline-flex',
  'table', 'table-row', 'table-cell', 'none',
]);

function cleanStyle(style: string): string {
  const kept: string[] = [];
  for (const decl of style.split(';')) {
    const idx = decl.indexOf(':');
    if (idx === -1) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const value = decl.slice(idx + 1).trim().replace(/!important/gi, '').trim();
    if (!SAFE_CSS_PROPS.has(prop) || !value) continue;
    if (/url\s*\(|expression\s*\(|javascript:|-moz-binding|behavior\s*:|\\|\/\*|[<>"']/.test(value.toLowerCase())) {
      if (prop !== 'font-family' || /url\s*\(|expression\s*\(|javascript:|\\|\/\*/.test(value.toLowerCase())) {
        continue;
      }
    }
    if (prop === 'display' && !SAFE_DISPLAY.has(value.toLowerCase())) continue;
    kept.push(`${prop}:${value}`);
  }
  return kept.join(';');
}

function isSafeImgSrc(src: string): boolean {
  const s = src.trim();
  if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(s)) return true;
  try {
    return new URL(s).protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeHref(href: string): boolean {
  const s = href.trim();
  if (s.startsWith('#')) return true;
  if (s.startsWith('/') && !s.startsWith('//') && !s.startsWith('/\\')) return true;
  try {
    return ['https:', 'mailto:', 'tel:'].includes(new URL(s).protocol);
  } catch {
    return false;
  }
}

export function sanitizeLetterHtml(html: string): string {
  return sanitizeHtml((html || '').slice(0, 100_000), {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: { '*': ALLOWED_ATTR },
    allowedSchemes: ['https', 'mailto', 'tel', 'data'],
    allowedSchemesByTag: {
      a: ['https', 'mailto', 'tel'],
      img: ['https', 'data'],
    },
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      '*': (tagName, attribs) => {
        const clean: Record<string, string> = { ...attribs };
        if (clean.style) {
          const cleaned = cleanStyle(clean.style);
          if (cleaned) clean.style = cleaned;
          else delete clean.style;
        }
        if (tagName === 'img') {
          if (!clean.src || !isSafeImgSrc(clean.src)) delete clean.src;
        }
        if (tagName === 'a') {
          if (!clean.href || !isSafeHref(clean.href)) delete clean.href;
          clean.rel = 'noopener noreferrer';
          if (clean.target && clean.target !== '_blank') delete clean.target;
        }
        return { tagName, attribs: clean };
      },
    },
  });
}
