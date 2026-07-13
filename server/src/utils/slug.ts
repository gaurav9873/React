/**
 * "Sony WH-1000XM5 (Black)" -> "sony-wh-1000xm5-black".
 *
 * NFKD decomposition + stripping the combining-marks block (U+0300–U+036F) folds "Café"
 * to "cafe" rather than dropping the é and producing "caf". Slugs end up in URLs and in a
 * UNIQUE index, so determinism matters more than elegance here.
 */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200);
}
