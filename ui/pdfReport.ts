import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ProviderAssessment } from "../src/types";
import { renderMarkdownReport } from "../src/report";
import { needsCanvasRendering, wrapPdfLine } from "./pdfText.js";

function sanitizeForStandardFont(text: string): string {
  return text.replace(/[^\x20-\x7E£¥§©®°±²³µ¶·¸¹º»¼½¾¿×÷]/g, "?");
}

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 40;
const MAX_WIDTH = PAGE_WIDTH - MARGIN * 2;
const LINE_HEIGHT = 14;
const INK = rgb(0.08, 0.12, 0.11);
const SHAPED_FONT_FAMILY = "Shabnam, Tahoma, sans-serif";

function canvasFont(size: number, bold: boolean): string {
  return `${bold ? "700" : "400"} ${size}px ${SHAPED_FONT_FAMILY}`;
}

interface ShapedLine {
  pngBytes: Uint8Array;
  widthPt: number;
  heightPt: number;
}

/**
 * Shape one Arabic-script line with the browser's text engine (correct
 * letter joining, ligatures and bidi order) and return it as a PNG.
 * The text is no longer extractable on that line — that is the unavoidable
 * trade-off: pdf-lib's standard fonts replace Persian with "?" and an
 * embedded raw font would draw unshaped, disconnected, LTR-ordered glyphs.
 */
async function shapeLineAsPng(
  ctx: CanvasRenderingContext2D,
  text: string,
  size: number,
  bold: boolean,
): Promise<ShapedLine> {
  const scale = 3;
  ctx.font = canvasFont(size, bold);
  const textWidthPt = ctx.measureText(text).width;
  if (textWidthPt <= 0) throw new Error("Empty shaped line.");

  const canvas = ctx.canvas;
  const paddingPt = 2;
  canvas.width = Math.ceil((textWidthPt + paddingPt * 2) * scale);
  canvas.height = Math.ceil(size * 1.9 * scale);

  // Resizing the canvas resets its state, so configure it afterwards.
  ctx.scale(scale, scale);
  ctx.font = canvasFont(size, bold);
  ctx.fillStyle = "rgb(20, 31, 28)";
  ctx.textBaseline = "middle";
  const firstStrong = text.match(/[\u0600-\u06FF\u0750-\u077FA-Za-z]/)?.[0] ?? "";
  const rtl = /[\u0600-\u06FF\u0750-\u077F]/.test(firstStrong);
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = rtl ? "right" : "left";
  ctx.fillText(text, rtl ? textWidthPt + paddingPt : paddingPt, canvas.height / scale / 2);

  const dataUrl = canvas.toDataURL("image/png");
  const pngBytes = new Uint8Array(await (await fetch(dataUrl)).arrayBuffer());
  return { pngBytes, widthPt: canvas.width / scale, heightPt: canvas.height / scale };
}

export async function downloadPdfReport(assessments: ProviderAssessment[]): Promise<void> {
  const markdown = renderMarkdownReport(assessments);
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

  // Set up the shaping canvas only when the report actually contains
  // Arabic-script text; pure-English reports stay fully selectable text.
  let canvasCtx: CanvasRenderingContext2D | null = null;
  if (needsCanvasRendering(markdown) && typeof document !== "undefined") {
    try {
      await Promise.all([
        document.fonts.load(`400 10px Shabnam`),
        document.fonts.load(`700 13px Shabnam`),
      ]);
    } catch {
      // Fall through: the canvas will shape with a system Arabic font.
    }
    canvasCtx = document.createElement("canvas").getContext("2d");
  }

  const measureCanvas = (text: string, size: number, bold: boolean): number => {
    if (!canvasCtx) return text.length * size * 0.55;
    const previous = canvasCtx.font;
    canvasCtx.font = canvasFont(size, bold);
    const width = canvasCtx.measureText(text).width;
    canvasCtx.font = previous;
    return width;
  };

  let page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  const ensureSpace = (needed: number) => {
    if (y < MARGIN + needed) {
      page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
    }
  };

  for (const rawLine of markdown.split("\n")) {
    const isHeading = /^#{1,6}\s/.test(rawLine);
    const displayLine = rawLine.replace(/^#{1,6}\s+/, "").trim();
    if (!displayLine) {
      y -= LINE_HEIGHT * 0.6;
      continue;
    }
    const size = isHeading ? 13 : 9.5;
    const shaped = canvasCtx !== null && needsCanvasRendering(displayLine);
    const measure = shaped
      ? (text: string) => measureCanvas(text, size, isHeading)
      : (text: string) =>
          (isHeading ? boldFont : font).widthOfTextAtSize(sanitizeForStandardFont(text), size);
    const wrapped = wrapPdfLine(displayLine, MAX_WIDTH, measure);

    for (const line of wrapped) {
      if (shaped && canvasCtx) {
        try {
          const shapedLine = await shapeLineAsPng(canvasCtx, line, size, isHeading);
          ensureSpace(shapedLine.heightPt);
          const image = await doc.embedPng(shapedLine.pngBytes);
          page.drawImage(image, {
            x: MARGIN,
            y: y - shapedLine.heightPt,
            width: Math.min(shapedLine.widthPt, MAX_WIDTH),
            height: shapedLine.heightPt,
          });
          y -= Math.max(LINE_HEIGHT, shapedLine.heightPt);
          continue;
        } catch {
          // Fall through to the sanitized-text path for this line.
        }
      }
      ensureSpace(LINE_HEIGHT);
      page.drawText(sanitizeForStandardFont(line), {
        x: MARGIN,
        y,
        size,
        font: isHeading ? boldFont : font,
        color: INK,
        maxWidth: MAX_WIDTH,
      });
      y -= LINE_HEIGHT;
    }
  }

  const bytes = await doc.save();
  const copy = bytes.slice();
  const blob = new Blob([copy.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "modelmirage-report.pdf";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
