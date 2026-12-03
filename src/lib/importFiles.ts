// =====================================================================
// Import standard Office/plaintext files into BoxOffice editors (M5f).
// Converts .docx → HTML, .pptx → basic SlidesData JSON, .xlsx → workbook
// JSON, and reads .md/.txt/.py as plain text.
// =====================================================================

import type { DocType } from '@/types';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { aoaToWorkbook } from '@/components/boxoffice/editors/spreadsheet-utils';
import { defaultSlidesData } from '@/components/boxoffice/editors/slides/utils';

export interface ImportedDocument {
  docType: DocType;
  content: string;
  title?: string;
}

/** Convert a .docx File to HTML using mammoth. */
export async function importDocx(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer }, {
    styleMap: [
      'p[style-name="Heading 1"] => h1',
      'p[style-name="Heading 2"] => h2',
      'p[style-name="Heading 3"] => h3',
    ],
  });
  return result.value;
}

/** Convert an .xlsx/.xls File to the Spreadsheet editor's JSON payload. */
export async function importXlsxFile(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const data = new Uint8Array(arrayBuffer);
  const wb = XLSX.read(data, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }) as any[][];
  const normalized = aoa.map((row) =>
    row.map((cell) => (cell instanceof Date ? cell.toISOString() : cell))
  );
  const workbook = aoaToWorkbook(normalized, ws['A1']?.w || 'Sheet1');
  return JSON.stringify({ workbook, metadata: {} });
}

/** Convert a .csv File to the Spreadsheet editor's JSON payload. */
export async function importCsvFile(file: File): Promise<string> {
  const text = await file.text();
  const wb = XLSX.read(text, { type: 'string' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }) as any[][];
  const normalized = aoa.map((row) =>
    row.map((cell) => (cell instanceof Date ? cell.toISOString() : cell))
  );
  const workbook = aoaToWorkbook(normalized, 'Sheet1');
  return JSON.stringify({ workbook, metadata: {} });
}

/** Basic .pptx text extraction into a simple SlidesData JSON payload. */
export async function importPptxFile(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const slideRegex = /^ppt\/slides\/slide(\d+)\.xml$/;
  const slides: { index: number; xml: string }[] = [];

  zip.forEach((path) => {
    const match = path.match(slideRegex);
    if (match) {
      slides.push({ index: parseInt(match[1], 10), xml: '' });
    }
  });

  // Sort slides by index and read text from each
  const sorted = await Promise.all(
    slides.map(async (s) => {
      const xml = await zip.file(`ppt/slides/slide${s.index}.xml`)?.async('text') || '';
      return { index: s.index, xml };
    })
  );
  sorted.sort((a, b) => a.index - b.index);

  const data = defaultSlidesData();
  data.slides = sorted.map((s) => {
    // Extract text between <a:t> tags
    const texts: string[] = [];
    const re = /<a:t>([^<]*)<\/a:t>/g;
    let m;
    while ((m = re.exec(s.xml)) !== null) {
      texts.push(m[1]);
    }
    const content = texts.join('\n');
    return {
      id: `slide-${s.index}`,
      bg: data.masterSlide?.bg || '#ffffff',
      layout: 'title-and-content',
      elements: content
        ? [
            {
              id: `el-${s.index}-1`,
              type: 'text' as const,
              x: 40,
              y: 40,
              w: 880,
              h: 520,
              content,
              style: { fontSize: 18, color: '#0f172a', align: 'left' },
            },
          ]
        : [],
      notes: '',
      transition: { type: 'none', duration: 0.5 },
      hidden: false,
    };
  });

  if (data.slides.length === 0) {
    data.slides = defaultSlidesData().slides;
  }

  return JSON.stringify(data);
}

/** Read a generic document File and return editor-ready content. */
export async function readDocumentFile(file: File): Promise<ImportedDocument> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const title = file.name.replace(/\.[^.]+$/, '');

  if (ext === 'docx' || ext === 'doc') {
    const html = await importDocx(file);
    return { docType: 'word', content: html, title };
  }

  if (ext === 'pptx' || ext === 'ppt') {
    const json = await importPptxFile(file);
    return { docType: 'slides', content: json, title };
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const json = await importXlsxFile(file);
    return { docType: 'spreadsheet', content: json, title };
  }

  if (ext === 'csv') {
    const json = await importCsvFile(file);
    return { docType: 'spreadsheet', content: json, title };
  }

  if (ext === 'html' || ext === 'htm') {
    const text = await file.text();
    return { docType: 'markdown', content: text, title };
  }

  if (ext === 'md') {
    const text = await file.text();
    return { docType: 'markdown', content: text, title };
  }

  // Scripts, plain text and every supported bio/data format open in the
  // Code Editor; unknown extensions fall back to it as plain text too.
  const text = await file.text();
  return { docType: 'code', content: text, title };
}
