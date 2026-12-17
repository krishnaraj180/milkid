import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createPdfBytes, type PdfFontBytes } from '@/lib/pdf';

async function loadServerFonts(): Promise<PdfFontBytes> {
  const fontDirectory = join(process.cwd(), 'public', 'fonts');
  const [latin, latinExt, tamil] = await Promise.all([
    readFile(join(fontDirectory, 'noto-sans-latin-400-normal.woff')),
    readFile(join(fontDirectory, 'noto-sans-latin-ext-400-normal.woff')),
    readFile(join(fontDirectory, 'noto-sans-tamil-tamil-400-normal.woff')),
  ]);
  return { latin, latinExt, tamil };
}

export async function buildPdfBuffer(title: string, lines: string[]): Promise<Buffer> {
  return Buffer.from(await createPdfBytes(title, lines, await loadServerFonts()));
}
