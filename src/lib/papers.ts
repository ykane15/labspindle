// =====================================================================
// Paper PDF tools for Literature entries.
// - Attach a local PDF (copied into the app data dir so it stays
//   readable across sessions, independent of the original location)
// - Extract text with pdf.js for AI summarization
// - Find an open-access PDF via OpenAlex (by DOI) and download it
//   through the Tauri HTTP plugin (no CORS limits)
// =====================================================================

import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { mkdir, readFile, writeFile, exists } from '@tauri-apps/plugin-fs';
import { appLocalDataDir, join } from '@tauri-apps/api/path';
import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/** Directory inside the app data dir where paper PDFs are stored. */
async function papersDir(): Promise<string> {
  const dir = await join(await appLocalDataDir(), 'papers');
  if (!(await exists(dir))) {
    await mkdir(dir, { recursive: true });
  }
  return dir;
}

/** Absolute path of the stored PDF for a literature entry. */
export async function paperPdfPath(entryId: number): Promise<string> {
  return join(await papersDir(), `paper-${entryId}.pdf`);
}

/**
 * Let the user pick a PDF and copy it into the app data dir.
 * Returns the stored path, or null if the user cancelled.
 */
export async function attachPdfToEntry(entryId: number): Promise<string | null> {
  const selected = await openDialog({
    multiple: false,
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (!selected || typeof selected !== 'string') return null;
  const bytes = await readFile(selected);
  const dest = await paperPdfPath(entryId);
  await writeFile(dest, bytes);
  return dest;
}

/**
 * Download a PDF into the app data dir (CORS-free via the Tauri HTTP
 * plugin). Tries each candidate URL in order; throws the last error when
 * none yields a real PDF.
 */
export async function downloadPdfToEntry(entryId: number, urls: string[]): Promise<string> {
  let lastError: Error = new Error('No PDF URL available');
  for (const url of urls) {
    try {
      const response = await tauriFetch(url, {
        method: 'GET',
        connectTimeout: 20000,
        headers: {
          // Some repositories reject requests without a UA
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) LabSpindle/1.0',
        },
      });
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status} while downloading PDF`);
        continue;
      }
      const buffer = await response.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      // Reject HTML landing pages masquerading as PDF links
      if (bytes.length < 5 || bytes[0] !== 0x25 || bytes[1] !== 0x50) {
        lastError = new Error('The downloaded file is not a PDF');
        continue;
      }
      const dest = await paperPdfPath(entryId);
      await writeFile(dest, bytes);
      return dest;
    } catch (e: any) {
      lastError = e instanceof Error ? e : new Error(String(e));
    }
  }
  throw lastError;
}

/**
 * Find candidate open-access PDF URLs for a DOI via the OpenAlex API,
 * best first: dedicated OA location, primary location, then every other
 * indexed location (institutional repositories such as HAL/PMC often
 * carry the PDF when the publisher hides it).
 */
export async function findOpenAccessPdfs(doi: string): Promise<string[]> {
  const clean = doi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
  if (!clean) return [];
  const url = `https://api.openalex.org/works/doi:${encodeURIComponent(clean)}`;
  const response = await fetch(url, { method: 'GET' });
  if (!response.ok) return [];
  const data = await response.json();
  const candidates: string[] = [];
  const push = (u: any) => {
    if (typeof u === 'string' && u && !candidates.includes(u)) candidates.push(u);
  };
  push(data?.best_oa_location?.pdf_url);
  push(data?.primary_location?.pdf_url);
  for (const loc of data?.locations || []) push(loc?.pdf_url);
  return candidates;
}

/**
 * Extract plain text from a stored PDF for AI prompts.
 * Reads at most `maxPages` pages and `maxChars` characters.
 */
export async function extractPdfText(
  path: string,
  maxPages = 20,
  maxChars = 12000
): Promise<string> {
  const bytes = await readFile(path);
  const task = pdfjs.getDocument({ data: bytes });
  const doc = await task.promise;
  const pageCount = Math.min(doc.numPages, maxPages);
  let out = '';
  for (let i = 1; i <= pageCount; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item: any) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (pageText) out += (out ? '\n\n' : '') + pageText;
    if (out.length >= maxChars) break;
  }
  await task.destroy();
  if (out.length > maxChars) out = out.slice(0, maxChars) + '…';
  return out;
}
