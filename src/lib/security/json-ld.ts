/**
 * json-ld.ts — JSON.stringify for <script type="application/ld+json">
 * blocks. Escapes `<` (so a string containing "</script>" cannot
 * break out of the script element) plus the JS line separators
 * U+2028/U+2029. The result is still valid JSON and parses to the
 * identical value.
 */
export function jsonLdStringify(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
