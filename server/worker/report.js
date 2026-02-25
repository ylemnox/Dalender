import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const wrapText = (text, maxLength) => {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    if (!line) {
      line = word;
      continue;
    }
    if (`${line} ${word}`.length > maxLength) {
      lines.push(line);
      line = word;
      continue;
    }
    line = `${line} ${word}`;
  }
  if (line) lines.push(line);
  return lines;
};

const sanitizeText = (text) =>
  text
    .replaceAll("→", "->")
    .replaceAll("–", "-")
    .replaceAll("—", "-")
    .replace(/[^\x20-\x7E]/g, "");

const toBase64 = (bytes) => Buffer.from(bytes).toString("base64");

export const buildReportPdf = async ({
  email,
  weekStart,
  weekEnd,
  summary,
  stats,
  reflections
}) => {
  const document = await PDFDocument.create();
  const page = document.addPage([595, 842]);
  const font = await document.embedFont(StandardFonts.Helvetica);
  const titleColor = rgb(0.25, 0.33, 0.27);
  const textColor = rgb(0.2, 0.18, 0.14);
  let cursorY = 790;
  const left = 48;

  const drawLine = (text, size, spacing = 6, color = textColor) => {
    if (cursorY < 60) return;
    const safeText = sanitizeText(text);
    if (!safeText) {
      cursorY -= size + spacing;
      return;
    }
    page.drawText(safeText, { x: left, y: cursorY, size, font, color });
    cursorY -= size + spacing;
  };

  drawLine("S.P.R.O.U.T. Weekly Report", 20, 10, titleColor);
  drawLine(`Week: ${weekStart} - ${weekEnd}`, 12);
  drawLine(`Recipient: ${email}`, 12, 12);
  drawLine("Summary", 14, 8, titleColor);
  wrapText(sanitizeText(summary), 90).forEach((line) => drawLine(line, 12, 4));
  drawLine("", 12, 8);
  drawLine("Highlights", 14, 8, titleColor);
  drawLine(`Completed: ${stats.completed}`, 12, 4);
  drawLine(`Reflections: ${stats.reflections}`, 12, 10);
  if (reflections.length) {
    drawLine("Reflection snippets", 12, 6, titleColor);
    reflections.forEach((entry) => {
      const snippet = sanitizeText(
        `${entry.date} - ${entry.text}${entry.emoji ? ` ${entry.emoji}` : ""}`
      );
      wrapText(snippet, 90).forEach((line) => drawLine(line, 11, 4));
      drawLine("", 11, 4);
    });
  }

  const pdfBytes = await document.save();
  return toBase64(pdfBytes);
};

export const buildReportHtml = ({ weekStart, weekEnd, summary }) => {
  const summaryLines = wrapText(summary, 120)
    .map((line) => `<p>${line}</p>`)
    .join("");
  return `
    <div style="font-family: sans-serif; color: #4b3b2a;">
      <h2>S.P.R.O.U.T. Weekly Report</h2>
      <p><strong>Week:</strong> ${weekStart} - ${weekEnd}</p>
      <h3>Summary</h3>
      ${summaryLines}
    </div>
  `;
};
