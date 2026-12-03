// =====================================================================
// LabSpindle native document file format (.labdoc) — M5e
// Office-style file-backed documents: one JSON file per document that
// round-trips losslessly for all six BoxOffice doc types.
// =====================================================================

import type { LabDocFile, Protocol } from '@/types';
import { isTauri } from './tauri';
import { readDocumentFile } from './importFiles';
import { normalizeSavePath } from './pathUtils';

export const LABDOC_EXT = 'labdoc';

export function isFileBacked(p?: Protocol | null): boolean {
  return !!p?.filePath;
}

export function labDocDefaultName(title: string): string {
  const safe = title.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 50) || 'document';
  return `${safe}.${LABDOC_EXT}`;
}

export function labDocNameFromPath(path: string): string {
  return path.replace(/\\/g, '/').split('/').pop()?.replace(/\.labdoc$/i, '') || 'document';
}

export function buildLabDoc(p: Protocol, content: string): LabDocFile {
  return {
    version: 1,
    docType: p.docType,
    name: p.title,
    content,
    citationStyle: p.settings?.citationStyle,
    metadata: {
      createdAt: p.createdAt,
      updatedAt: new Date().toISOString(),
    },
  };
}

/** Write a .labdoc file to an absolute path. */
export async function writeLabDoc(path: string, doc: LabDocFile): Promise<void> {
  if (!isTauri()) {
    throw new Error('File-backed documents require Tauri');
  }
  const { writeFile } = await import('@tauri-apps/plugin-fs');
  const bytes = new TextEncoder().encode(JSON.stringify(doc, null, 2));
  await writeFile(path, bytes);
}

/** Read and parse a .labdoc file from an absolute path. */
export async function readLabDoc(path: string): Promise<LabDocFile> {
  if (!isTauri()) {
    throw new Error('File-backed documents require Tauri');
  }
  const { readFile } = await import('@tauri-apps/plugin-fs');
  const bytes = await readFile(path);
  const text = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(text) as LabDocFile;
  if (!parsed.docType || typeof parsed.content !== 'string') {
    throw new Error('Invalid .labdoc file');
  }
  return parsed;
}

/** Show a native Save dialog and return the chosen path, or null if cancelled. */
export async function pickSaveLabDoc(defaultName: string): Promise<string | null> {
  if (!isTauri()) return null;
  const { save } = await import('@tauri-apps/plugin-dialog');
  const path = await save({
    defaultPath: defaultName,
    filters: [{ name: 'LabSpindle Document', extensions: [LABDOC_EXT] }],
  });
  return path ? normalizeSavePath(path) : null;
}

/** Show a native Open dialog and return the chosen path, or null if cancelled. */
export async function pickOpenLabDoc(): Promise<string | null> {
  if (!isTauri()) return null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  const selected = await open({
    multiple: false,
    filters: [{ name: 'LabSpindle Document', extensions: [LABDOC_EXT] }],
  });
  if (!selected || Array.isArray(selected)) return null;
  return selected;
}

/** Read a file-backed document and return a Protocol-shaped stub plus content.
 *  Handles the legacy `.labdoc` JSON container and standard formats (.docx,
 *  .pptx, .xlsx, .csv, .md, .txt, .py) via the same import pipeline BoxOffice
 *  uses, so file-backed documents load correctly in any window. */
export async function loadFileBackedDocument(path: string): Promise<{ protocol: Protocol; content: string }> {
  const now = new Date().toISOString();

  if (path.toLowerCase().endsWith('.labdoc')) {
    const doc = await readLabDoc(path);
    const protocol: Protocol = {
      id: 0, // assigned by store
      title: doc.name || 'Untitled',
      description: '', // content lives on disk
      steps: [],
      category: '',
      tags: [],
      projectId: null,
      docType: doc.docType,
      settings: doc.citationStyle ? { citationStyle: doc.citationStyle } : {},
      filePath: path,
      createdAt: doc.metadata?.createdAt || now,
    };
    return { protocol, content: doc.content };
  }

  if (!isTauri()) {
    throw new Error('File-backed documents require Tauri');
  }
  const { readFile } = await import('@tauri-apps/plugin-fs');
  const bytes = await readFile(path);
  const file = new File([bytes], path.split('/').pop() || 'file');
  const imported = await readDocumentFile(file);
  const protocol: Protocol = {
    id: 0, // assigned by store
    title: imported.title || 'Untitled',
    description: '', // content lives on disk
    steps: [],
    category: '',
    tags: [],
    projectId: null,
    docType: imported.docType,
    settings: {},
    filePath: path,
    createdAt: now,
  };
  return { protocol, content: imported.content };
}
