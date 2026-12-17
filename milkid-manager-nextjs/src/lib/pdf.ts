const BODY_LINES_PER_PAGE = 46;
const MAX_LINE_LENGTH = 86;

function escapePdfText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapPdfLine(value: string): string[] {
  const text = String(value).replace(/[^\x20-\x7E]/g, ' ');
  if (text.length <= MAX_LINE_LENGTH) return [text];

  const wrapped: string[] = [];
  let remaining = text;
  while (remaining.length > MAX_LINE_LENGTH) {
    let breakAt = remaining.lastIndexOf(' ', MAX_LINE_LENGTH);
    if (breakAt <= 0) breakAt = MAX_LINE_LENGTH;
    wrapped.push(remaining.slice(0, breakAt));
    remaining = remaining.slice(breakAt).trimStart();
  }
  if (remaining) wrapped.push(remaining);
  return wrapped;
}

function createPdfDocument(title: string, lines: string[]): string {
  const wrappedLines = lines.flatMap(wrapPdfLine);
  const pages: string[][] = [];
  for (let i = 0; i < wrappedLines.length; i += BODY_LINES_PER_PAGE) {
    pages.push(wrappedLines.slice(i, i + BODY_LINES_PER_PAGE));
  }
  if (!pages.length) pages.push([]);

  const pageIds = pages.map((_, index) => 4 + index * 2);
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>',
  ];

  pages.forEach((pageLines, index) => {
    const pageId = pageIds[index];
    const contentId = pageId + 1;
    const streamLines = [
      'BT',
      '/F1 14 Tf',
      '50 770 Td',
      `(${escapePdfText(String(title).replace(/[^\x20-\x7E]/g, ' '))}) Tj`,
      '/F1 10 Tf',
      '0 -22 Td',
    ];

    for (const line of pageLines) {
      streamLines.push(`(${escapePdfText(line)}) Tj`);
      streamLines.push('0 -15 Td');
    }
    streamLines.push('ET');

    const stream = streamLines.join('\n');
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return pdf;
}

export function buildPdfBlob(title: string, lines: string[]): Blob {
  return new Blob([createPdfDocument(title, lines)], { type: 'application/pdf' });
}

export function buildPdfBuffer(title: string, lines: string[]): Buffer {
  return Buffer.from(createPdfDocument(title, lines), 'ascii');
}
