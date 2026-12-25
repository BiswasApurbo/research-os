/** Turns the Markdown our own exporters write into a paginated PDF. Loaded on demand. */

const ASCII: Record<string, string> = {
  "−": "-", "–": "-", "—": "-", "×": "x", "√": "sqrt", "Σ": "sum ", "²": "^2", "ₖ": "_k", "₁": "1", "₂": "2",
  "“": '"', "”": '"', "‘": "'", "’": "'", "→": "->", "…": "...", "±": "+/-", "κ": "kappa", "\u00a0": " ",
};

/** The built-in PDF fonts cover Latin-1 only; anything else would print as garbage, so it becomes "?". */
export function toPdfText(s: string): string {
  return [...s.normalize("NFC")].map((c) => ASCII[c] ?? (c.charCodeAt(0) <= 255 && c.length === 1 ? c : "?")).join("");
}

export const hasUnsupportedText = (s: string) => toPdfText(s).split("?").length > s.split("?").length;

export async function markdownToPdf(markdown: string): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 48;
  const width = doc.internal.pageSize.getWidth() - margin * 2;
  const bottom = doc.internal.pageSize.getHeight() - margin;
  let y = margin;

  const write = (text: string, size: number, style: "normal" | "bold", font: "helvetica" | "courier" = "helvetica", indent = 0) => {
    doc.setFont(font, style).setFontSize(size);
    for (const line of doc.splitTextToSize(text || " ", width - indent) as string[]) {
      if (y + size > bottom) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin + indent, y + size);
      y += size * 1.35;
    }
  };

  const lines = toPdfText(markdown).split("\n");
  let code = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("```")) {
      code = !code;
    } else if (code) write(line, 9, "normal", "courier", 8);
    else if (/^#{1,3} /.test(line)) {
      const level = line.indexOf(" ");
      y += level === 1 ? 0 : 10;
      // Keep a heading with at least two lines of what follows it.
      if (y + 48 > bottom) {
        doc.addPage();
        y = margin;
      }
      write(line.slice(level + 1), [18, 13, 11][level - 1], "bold");
      y += 3;
    } else if (line.startsWith("|")) {
      const rows: string[][] = [];
      for (; i < lines.length && lines[i].startsWith("|"); i++)
        if (!/^\|[-|]+\|$/.test(lines[i]))
          rows.push(lines[i].slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\([\\|])/g, "$1")));
      i--;
      const cols = Math.max(...rows.map((r) => r.length));
      const weight = Array.from({ length: cols }, (_, c) => Math.min(40, Math.max(5, ...rows.map((r) => (r[c] ?? "").length))));
      const total = weight.reduce((a, b) => a + b, 0);
      const w = weight.map((x) => (x / total) * width);
      for (const [r, row] of rows.entries()) {
        doc.setFont("helvetica", r === 0 ? "bold" : "normal").setFontSize(8);
        const cells = w.map((cw, c) => doc.splitTextToSize(row[c] || " ", cw - 6) as string[]);
        const height = Math.max(...cells.map((c) => c.length)) * 10 + 5;
        if (y + height > bottom) {
          doc.addPage();
          y = margin;
        }
        let x = margin;
        cells.forEach((c, k) => {
          doc.text(c, x + 3, y + 10, { lineHeightFactor: 1.25 });
          x += w[k];
        });
        doc.setDrawColor(190).line(margin, y + height, margin + width, y + height);
        y += height;
      }
      y += 4;
    } else if (line.startsWith("- ")) write(`-  ${line.slice(2)}`, 9.5, "normal", "helvetica", 8);
    else if (line.trim() === "") y += 5;
    else write(line.replaceAll("**", ""), 10, line.startsWith("**") ? "bold" : "normal");
  }
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p).setFont("helvetica", "normal").setFontSize(8);
    doc.text(`Page ${p} of ${pages}`, margin + width, bottom + 24, { align: "right" });
  }
  return doc.output("blob");
}
