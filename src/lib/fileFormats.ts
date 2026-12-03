// =====================================================================
// BoxOffice file format mapping (M5f).
// Every editor saves to a standard, interoperable file format and can
// reopen files created by external apps where supported.
// =====================================================================

import type { DocType } from '@/types';
import { isCodeExtension, allCodeExtensions } from '@/lib/editor/codeFormats';

export interface FormatInfo {
  extensions: string[];
  defaultExtension: string;
  label: string;
  labelZh: string;
  mimeType: string;
}

export const OFFICE_FORMATS: Record<DocType, FormatInfo> = {
  word: {
    extensions: ['docx', 'doc'],
    defaultExtension: 'docx',
    label: 'Word Document',
    labelZh: 'Word 文档',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  slides: {
    extensions: ['pptx', 'ppt'],
    defaultExtension: 'pptx',
    label: 'PowerPoint Presentation',
    labelZh: 'PowerPoint 演示文稿',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  },
  spreadsheet: {
    extensions: ['xlsx', 'xls', 'csv'],
    defaultExtension: 'xlsx',
    label: 'Excel Spreadsheet',
    labelZh: 'Excel 表格',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  markdown: {
    extensions: ['md', 'markdown', 'html', 'htm', 'txt'],
    defaultExtension: 'md',
    label: 'Markdown Document',
    labelZh: 'Markdown 文档',
    mimeType: 'text/markdown',
  },
  text: {
    extensions: ['txt'],
    defaultExtension: 'txt',
    label: 'Plain Text',
    labelZh: '纯文本',
    mimeType: 'text/plain',
  },
  python: {
    extensions: ['py'],
    defaultExtension: 'py',
    label: 'Python Script',
    labelZh: 'Python 脚本',
    mimeType: 'text/x-python',
  },
  code: {
    extensions: ['txt'],
    defaultExtension: 'txt',
    label: 'Code / Data File',
    labelZh: '代码 / 数据文件',
    mimeType: 'text/plain',
  },
};

export function normalizeExtension(ext: string): string {
  return ext.toLowerCase().replace(/^\.+/, '');
}

export function docTypeFromExtension(ext: string): DocType | null {
  const e = normalizeExtension(ext);
  // Code/data formats (scripts, bio data, plain text) open in the Code Editor.
  // .md/.markdown/.html stay with the Markdown editor and .csv with the
  // Spreadsheet editor — both are checked after this.
  if (e === 'md' || e === 'markdown' || e === 'html' || e === 'htm') return 'markdown';
  if (e === 'csv') return 'spreadsheet';
  if (isCodeExtension(e)) return 'code';
  for (const [docType, info] of Object.entries(OFFICE_FORMATS) as [DocType, FormatInfo][]) {
    if (docType === 'text' || docType === 'python' || docType === 'code') continue; // legacy aliases
    if (info.extensions.includes(e)) return docType;
  }
  return null;
}

export function isKnownExtension(ext: string): boolean {
  return docTypeFromExtension(ext) !== null;
}

export function allOpenFilters(): { name: string; extensions: string[] }[] {
  const filters: { name: string; extensions: string[] }[] = [];
  for (const [docType, info] of Object.entries(OFFICE_FORMATS) as [DocType, FormatInfo][]) {
    // 'text'/'python' are legacy aliases and 'code' carries only a default
    // extension — the full code/data list is added below.
    if (docType === 'text' || docType === 'python' || docType === 'code') continue;
    filters.push({
      name: `${info.label} (${info.extensions.map((e) => `.${e}`).join(', ')})`,
      extensions: info.extensions,
    });
  }
  filters.push({
    name: 'Code / Data Files (scripts, bioinformatics formats)',
    extensions: allCodeExtensions(),
  });
  return filters;
}

export function safeFileName(base: string): string {
  return base.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 50) || 'document';
}

export function defaultFileName(title: string, docType: DocType): string {
  const ext = OFFICE_FORMATS[docType].defaultExtension;
  return `${safeFileName(title)}.${ext}`;
}

/** Native open dialog accepting all BoxOffice-supported formats. */
export async function pickOpenDocument(): Promise<string | null> {
  if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  const selected = await open({
    multiple: false,
    filters: [
      ...allOpenFilters(),
      { name: 'LabSpindle Document (legacy)', extensions: ['labdoc'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (!selected || Array.isArray(selected)) return null;
  return selected;
}
