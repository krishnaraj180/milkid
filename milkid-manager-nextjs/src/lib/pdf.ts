import 'regenerator-runtime/runtime';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

const BODY_LINES_PER_PAGE = 46;
const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const TEXT_WIDTH = 512;
const FONT_FILES = {
  latin: '/fonts/noto-sans-latin-400-normal.woff',
  latinExt: '/fonts/noto-sans-latin-ext-400-normal.woff',
  tamil: '/fonts/noto-sans-tamil-tamil-400-normal.woff',
} as const;

export interface PdfFontBytes {
  latin: Uint8Array;
  latinExt: Uint8Array;
  tamil: Uint8Array;
}

interface FontFace {
  font: PDFFont;
  characters: Set<number>;
}

interface FontRun {
  font: PDFFont;
  text: string;
}

async function loadBrowserFonts(): Promise<PdfFontBytes> {
  const loadFont = async (url: string) => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Unable to load PDF fonts. Check the connection and try again.');
    }
    return new Uint8Array(await response.arrayBuffer());
  };
  const [latin, latinExt, tamil] = await Promise.all([
    loadFont(FONT_FILES.latin),
    loadFont(FONT_FILES.latinExt),
    loadFont(FONT_FILES.tamil),
  ]);
  return { latin, latinExt, tamil };
}

function createFontRuns(text: string, faces: FontFace[]): FontRun[] {
  const runs: FontRun[] = [];

  for (const character of Array.from(text)) {
    const codePoint = character.codePointAt(0)!;
    const face = faces.find(candidate => candidate.characters.has(codePoint));
    if (!face) {
      throw new Error(`The PDF fonts do not support character U+${codePoint.toString(16).toUpperCase()}.`);
    }

    const lastRun = runs[runs.length - 1];
    if (lastRun?.font === face.font) {
      lastRun.text += character;
    } else {
      runs.push({ font: face.font, text: character });
    }
  }

  return runs;
}

function measureText(text: string, size: number, faces: FontFace[]): number {
  return createFontRuns(text, faces).reduce(
    (width, run) => width + run.font.widthOfTextAtSize(run.text, size),
    0,
  );
}

function wrapPdfLine(value: string, size: number, faces: FontFace[]): string[] {
  const chunks = String(value).split(/(\s+)/u);
  const wrapped: string[] = [];
  let current = '';

  for (const chunk of chunks) {
    if (measureText(current + chunk, size, faces) <= TEXT_WIDTH) {
      current += chunk;
      continue;
    }

    if (current) wrapped.push(current.trimEnd());
    current = '';
    const token = chunk.trimStart();
    let segment = '';
    for (const character of Array.from(token)) {
      if (segment && measureText(segment + character, size, faces) > TEXT_WIDTH) {
        wrapped.push(segment);
        segment = character;
      } else {
        segment += character;
      }
    }
    current = segment;
  }

  if (current || !wrapped.length) wrapped.push(current);
  return wrapped;
}

export async function createPdfBytes(
  title: string,
  lines: string[],
  fontBytes: PdfFontBytes,
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);

  const sources = [fontBytes.latin, fontBytes.latinExt, fontBytes.tamil];
  const [latin, latinExt, tamil] = await Promise.all(
    sources.map(bytes => document.embedFont(bytes, { subset: true })),
  );
  const faces: FontFace[] = [
    { font: latin, characters: new Set(fontkit.create(fontBytes.latin).characterSet) },
    { font: latinExt, characters: new Set(fontkit.create(fontBytes.latinExt).characterSet) },
    { font: tamil, characters: new Set(fontkit.create(fontBytes.tamil).characterSet) },
  ];

  const titleLines = wrapPdfLine(title, 14, faces);
  const bodyLines = lines.flatMap(line =>
    String(line)
      .split(/\r?\n/u)
      .flatMap(value => wrapPdfLine(value, 10, faces)),
  );
  const pages: string[][] = [];
  for (let i = 0; i < bodyLines.length; i += BODY_LINES_PER_PAGE) {
    pages.push(bodyLines.slice(i, i + BODY_LINES_PER_PAGE));
  }
  if (!pages.length) pages.push([]);

  for (const pageLines of pages) {
    const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    let titleY = 748;
    for (const line of titleLines) {
      drawText(page, line, 50, titleY, 14, faces);
      titleY -= 18;
    }

    let bodyY = titleLines.length > 1 ? titleY - 4 : 716;
    for (const line of pageLines) {
      drawText(page, line, 50, bodyY, 10, faces);
      bodyY -= 15;
    }
  }

  return document.save({ useObjectStreams: false });
}

function drawText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  size: number,
  faces: FontFace[],
): void {
  for (const run of createFontRuns(text, faces)) {
    page.drawText(run.text, { x, y, size, font: run.font, color: rgb(0, 0, 0) });
    x += run.font.widthOfTextAtSize(run.text, size);
  }
}

export async function buildPdfBlob(title: string, lines: string[]): Promise<Blob> {
  const bytes = await createPdfBytes(title, lines, await loadBrowserFonts());
  const blobBytes = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(blobBytes).set(bytes);
  return new Blob([blobBytes], { type: 'application/pdf' });
}
