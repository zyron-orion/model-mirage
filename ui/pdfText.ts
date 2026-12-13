/**
 * Pure text helpers for PDF generation — no DOM, so they are unit-testable
 * under Node. The browser-side renderer in `pdfReport.ts` measures text
 * with a real canvas/font and feeds the measurements in here.
 */

const ARABIC_SCRIPT =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/**
 * True when the text contains Arabic-script characters (Persian/Arabic).
 * pdf-lib's standard fonts cannot encode those characters at all, and even
 * with an embedded font pdf-lib performs no complex-script shaping, so
 * such lines must be shaped by the browser (canvas) instead.
 */
export function needsCanvasRendering(text: string): boolean {
  return ARABIC_SCRIPT.test(text);
}

/**
 * Wrap one logical line to `maxWidth` using a caller-supplied measure
 * function (canvas pixels in the browser, font units in tests). Every word
 * is preserved; a token longer than a whole line is split across lines
 * instead of being truncated.
 */
export function wrapPdfLine(
  line: string,
  maxWidth: number,
  measure: (text: string) => number,
): string[] {
  const clean = line.replace(/\s+/g, " ").trim();
  if (!clean) return [""];
  const limit = Math.max(maxWidth, 1);

  const splitLongToken = (word: string, lines: string[]): string => {
    let rest = word;
    while (rest.length > 0 && measure(rest) > limit) {
      // Largest prefix that still fits; always advance by at least one
      // character so a single glyph wider than the limit cannot loop.
      let fit = 1;
      while (fit < rest.length && measure(rest.slice(0, fit + 1)) <= limit) {
        fit += 1;
      }
      lines.push(rest.slice(0, fit));
      rest = rest.slice(fit);
    }
    return rest;
  };

  const lines: string[] = [];
  let current = "";
  for (const word of clean.split(" ")) {
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate) <= limit) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = splitLongToken(word, lines);
    }
  }
  if (current) lines.push(current);
  return lines;
}
