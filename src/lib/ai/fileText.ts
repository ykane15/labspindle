// =====================================================================
// Extract plain text from attached files (PDF / Word / PowerPoint /
// Excel / text & code) so the AI assistant can read them as context.
// All processing is local — nothing leaves the device.
// =====================================================================

import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/** Context budget — plenty for kimi-k3, keeps requests and the DB sane. */
const MAX_CHARS = 120_000;
const MAX_PDF_PAGES = 40;

export interface ExtractedFile {
  title: string;
  meta: string;
  text: string;
}

const TRUNC_NOTE = '\n\n[… truncated]';

function cap(text: string): string {
  return text.length > MAX_CHARS ? text.slice(0, MAX_CHARS) + TRUNC_NOTE : text;
}

async function extractPdf(file: File): Promise<ExtractedFile> {
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  try {
    const pages = Math.min(doc.numPages, MAX_PDF_PAGES);
    let text = '';
    for (let i = 1; i <= pages; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      text += tc.items.map((it: any) => it.str ?? '').join(' ') + '\n\n';
      if (text.length > MAX_CHARS) break;
    }
    if (!text.trim()) {
      throw new Error('No extractable text — this PDF looks like scanned images. Paste page screenshots instead.');
    }
    const pageNote = doc.numPages > pages ? `first ${pages} of ${doc.numPages} pages` : `${doc.numPages} pages`;
    return { title: file.name, meta: `${pageNote}`, text: cap(text.trim()) };
  } finally {
    try { (doc as any).destroy(); } catch { /* older pdfjs typings lack destroy */ }
  }
}

async function extractDocx(file: File): Promise<ExtractedFile> {
  const mammoth = await import('mammoth');
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  const text = (result.value || '').trim();
  if (!text) throw new Error('No text found in this document.');
  return { title: file.name, meta: 'Word document', text: cap(text) };
}

async function extractSheet(file: File): Promise<ExtractedFile> {
  const wb = XLSX.read(await file.arrayBuffer());
  let text = '';
  for (const name of wb.SheetNames) {
    text += `## Sheet: ${name}\n${XLSX.utils.sheet_to_csv(wb.Sheets[name])}\n\n`;
    if (text.length > MAX_CHARS) break;
  }
  if (!text.trim()) throw new Error('No data found in this workbook.');
  return { title: file.name, meta: `${wb.SheetNames.length} sheet${wb.SheetNames.length > 1 ? 's' : ''}`, text: cap(text.trim()) };
}

async function extractPptx(file: File): Promise<ExtractedFile> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slideNames = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/slide(\d+)/)![1]) - Number(b.match(/slide(\d+)/)![1]));
  if (slideNames.length === 0) throw new Error('No slides found in this presentation.');
  let text = '';
  for (const name of slideNames) {
    const xml = await zip.files[name].async('string');
    const runs = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]);
    const n = name.match(/slide(\d+)/)![1];
    if (runs.length) text += `## Slide ${n}\n${runs.join(' ')}\n\n`;
    if (text.length > MAX_CHARS) break;
  }
  if (!text.trim()) throw new Error('No text found in this presentation.');
  return { title: file.name, meta: `${slideNames.length} slides`, text: cap(text.trim()) };
}

/** Extract readable text from an attached file. Throws with a clear message when unsupported. */
export async function extractFileText(file: File): Promise<ExtractedFile> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'pdf':
      return extractPdf(file);
    case 'docx':
      return extractDocx(file);
    case 'doc':
      throw new Error('Legacy .doc is not supported — save it as .docx first.');
    case 'xlsx':
    case 'xls':
      return extractSheet(file);
    case 'pptx':
      return extractPptx(file);
    case 'ppt':
      throw new Error('Legacy .ppt is not supported — save it as .pptx first.');
    case 'txt':
    case 'md':
    case 'markdown':
    case 'csv':
    case 'py':
    case 'json':
    case 'tex': {
      const text = (await file.text()).trim();
      if (!text) throw new Error('This file is empty.');
      return { title: file.name, meta: `.${ext} file`, text: cap(text) };
    }
    default:
      throw new Error(`Unsupported file type: .${ext || '?'} — use PDF, docx, pptx, xlsx, txt, md, csv or py.`);
  }
}
