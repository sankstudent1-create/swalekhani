/**
 * sanitize-html.ts — allowlist sanitizer for pasted letterhead
 * header/footer HTML (dashboard profiles).
 *
 * Replaces the old bypassable regex cleaner. Uses DOMPurify
 * (isomorphic-dompurify: real DOMPurify in the browser, jsdom-backed
 * on the server) with a strict allowlist tuned for letterheads:
 * safe structural tags, safe attributes, safe CSS properties only.
 * Scripts, iframes, forms, <base>, SVG, buttons, event handlers,
 * javascript:/data:text URLs and position:fixed overlays are all
 * stripped. Applied at save time (profiles page) and at every
 * render (dashboard preview + email HTML), so rows saved before
 * this fix are neutralised on display too.
 */
import DOMPurify from 'isomorphic-dompurify';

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
    // No url()/expression()/script-bearing values, no CSS escapes or
    // comments that could smuggle a second declaration past us.
    if (/url\s*\(|expression\s*\(|javascript:|-moz-binding|behavior\s*:|\\|\/\*|[<>"']/.test(value.toLowerCase())) {
      // font-family legitimately contains quotes — allow that one.
      if (prop !== 'font-family' || /url\s*\(|expression\s*\(|javascript:|\\|\/\*/.test(value.toLowerCase())) {
        continue;
      }
    }
    if (prop === 'display' && !SAFE_DISPLAY.has(value.toLowerCase())) continue;
    kept.push(`${prop}:${value}`);
  }
  return kept.join(';');
}

/** img src: https, or an embedded raster image. Nothing else. */
function isSafeImgSrc(src: string): boolean {
  const s = src.trim();
  if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(s)) return true;
  try {
    return new URL(s).protocol === 'https:';
  } catch {
    return false;
  }
}

/** a href: https, mailto, tel, in-page anchor, or same-site path
 *  (but never protocol-relative //host). */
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

let hookInstalled = false;
function installHook(): void {
  if (hookInstalled) return;
  hookInstalled = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    const el = node as unknown as {
      tagName?: string;
      getAttribute?: (n: string) => string | null;
      setAttribute?: (n: string, v: string) => void;
      removeAttribute?: (n: string) => void;
    };
    if (!el.getAttribute || !el.removeAttribute) return;
    const style = el.getAttribute('style');
    if (style) {
      const cleaned = cleanStyle(style);
      if (cleaned) el.setAttribute?.('style', cleaned);
      else el.removeAttribute('style');
    }
    const tag = (el.tagName || '').toLowerCase();
    if (tag === 'img') {
      const src = el.getAttribute('src');
      if (!src || !isSafeImgSrc(src)) el.removeAttribute('src');
    }
    if (tag === 'a') {
      const href = el.getAttribute('href');
      if (!href || !isSafeHref(href)) el.removeAttribute('href');
      el.setAttribute?.('rel', 'noopener noreferrer');
      const target = el.getAttribute('target');
      if (target && target !== '_blank') el.removeAttribute('target');
    }
  });
}

/** Sanitize pasted letterhead HTML. Input is length-capped so a
 *  pathological paste cannot stall the parser. */
export function sanitizeLetterHtml(html: string): string {
  installHook();
  return DOMPurify.sanitize((html || '').slice(0, 100_000), {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form',
      'link', 'meta', 'base', 'svg', 'math', 'button', 'input', 'select',
      'textarea', 'video', 'audio', 'source', 'title', 'noscript'],
    FORBID_ATTR: ['class', 'id', 'name', 'formaction', 'xlink:href', 'ping'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}
