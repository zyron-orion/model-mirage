import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ProviderAssessment } from "../src/types";
import { renderMarkdownReport } from "../src/report";

function sanitizeForStandardFont(text: string): string {
  return text.replace(/[^\x20-\x7E£¥§©®°±²³µ¶·¸¹º»¼½¾¿×÷]/g, "?");
}

function wrapLine(line: string, maxChars = 94): string[] {
  const clean = sanitizeForStandardFont(line).replace(/\s+/g, " ").trim();
  if (!clean) return [""];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word.slice(0, maxChars);
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function downloadPdfReport(assessments: ProviderAssessment[]): Promise<void> {
  const markdown = renderMarkdownReport(assessments);
  const wrapped = markdown.split("\n").flatMap((line) => wrapLine(line));
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 40;
  const lineHeight = 14;
  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  for (const line of wrapped) {
    if (y < margin + lineHeight) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
    const isHeading = line.startsWith("#");
    page.drawText(sanitizeForStandardFont(line), {
      x: margin,
      y,
      size: isHeading ? 13 : 9.5,
      font: isHeading ? bold : font,
      color: rgb(0.08, 0.12, 0.11),
      maxWidth: pageWidth - margin * 2,
    });
    y -= lineHeight;
  }

  const bytes = await doc.save();
  const copy = bytes.slice();
  const blob = new Blob([copy.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "modelmirage-report.pdf";
  anchor.click();
  URL.revokeObjectURL(url);
}
