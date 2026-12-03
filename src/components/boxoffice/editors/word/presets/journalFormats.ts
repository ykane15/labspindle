// =====================================================================
// BoxOffice Word Editor — Journal & Grant Presets
// =====================================================================

import type { Editor } from '@tiptap/react';

export type JournalId =
  | 'nature'
  | 'science'
  | 'cell'
  | 'pnas'
  | 'nih-r01'
  | 'nsf-proposal'
  | 'protocol';

export interface LayoutConfig {
  pageSize: 'a4' | 'letter' | 'legal';
  orientation: 'portrait' | 'landscape';
  columns: 1 | 2 | 3;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  lineNumbers: boolean;
  hyphenation: boolean;
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
}

export const DEFAULT_LAYOUT: LayoutConfig = {
  pageSize: 'a4',
  orientation: 'portrait',
  columns: 1,
  marginTop: 1440, // 1 inch in twips
  marginBottom: 1440,
  marginLeft: 1440,
  marginRight: 1440,
  lineNumbers: false,
  hyphenation: false,
  fontFamily: 'Georgia',
  fontSize: 12,
  lineHeight: 1.7,
};

const PRESETS: Record<JournalId, Partial<LayoutConfig>> = {
  nature: {
    pageSize: 'a4',
    orientation: 'portrait',
    columns: 2,
    marginTop: 1440,
    marginBottom: 1440,
    marginLeft: 1134, // 0.79 inch
    marginRight: 1134,
    lineNumbers: false,
    fontFamily: 'Helvetica',
    fontSize: 11,
    lineHeight: 1.5,
  },
  science: {
    pageSize: 'letter',
    orientation: 'portrait',
    columns: 1,
    marginTop: 1440,
    marginBottom: 1440,
    marginLeft: 1440,
    marginRight: 1440,
    lineNumbers: false,
    fontFamily: 'Arial',
    fontSize: 12,
    lineHeight: 1.6,
  },
  cell: {
    pageSize: 'letter',
    orientation: 'portrait',
    columns: 1,
    marginTop: 1440,
    marginBottom: 1440,
    marginLeft: 1440,
    marginRight: 1440,
    lineNumbers: true,
    fontFamily: 'Arial',
    fontSize: 11,
    lineHeight: 1.5,
  },
  pnas: {
    pageSize: 'letter',
    orientation: 'portrait',
    columns: 1,
    marginTop: 1440,
    marginBottom: 1440,
    marginLeft: 1440,
    marginRight: 1440,
    lineNumbers: false,
    fontFamily: 'Times New Roman',
    fontSize: 12,
    lineHeight: 1.7,
  },
  'nih-r01': {
    pageSize: 'letter',
    orientation: 'portrait',
    columns: 1,
    marginTop: 1440,
    marginBottom: 1440,
    marginLeft: 1008, // 0.7 inch
    marginRight: 1008,
    lineNumbers: false,
    fontFamily: 'Arial',
    fontSize: 11,
    lineHeight: 1.5,
  },
  'nsf-proposal': {
    pageSize: 'letter',
    orientation: 'portrait',
    columns: 1,
    marginTop: 1440,
    marginBottom: 1440,
    marginLeft: 1440,
    marginRight: 1440,
    lineNumbers: false,
    fontFamily: 'Arial',
    fontSize: 11,
    lineHeight: 1.5,
  },
  protocol: {
    pageSize: 'a4',
    orientation: 'portrait',
    columns: 1,
    marginTop: 1134,
    marginBottom: 1134,
    marginLeft: 1134,
    marginRight: 1134,
    lineNumbers: true,
    fontFamily: 'Georgia',
    fontSize: 11,
    lineHeight: 1.6,
  },
};

export function applyJournalPreset(
  id: JournalId,
  setLayoutConfig: (cfg: LayoutConfig | ((prev: LayoutConfig) => LayoutConfig)) => void,
  editor: Editor | null
): LayoutConfig {
  const preset = PRESETS[id] || {};
  const merged: LayoutConfig = { ...DEFAULT_LAYOUT, ...preset };
  setLayoutConfig(merged);

  if (editor) {
    // Apply font family via editor command. Line height is applied via CSS class.
    if (merged.fontFamily) {
      editor.chain().focus().setFontFamily(merged.fontFamily).run();
    }
  }

  return merged;
}

export const JOURNAL_OPTIONS: { id: JournalId; name: string; nameZh: string }[] = [
  { id: 'nature', name: 'Nature', nameZh: 'Nature' },
  { id: 'science', name: 'Science', nameZh: 'Science' },
  { id: 'cell', name: 'Cell', nameZh: 'Cell' },
  { id: 'pnas', name: 'PNAS', nameZh: 'PNAS' },
  { id: 'nih-r01', name: 'NIH R01', nameZh: 'NIH R01' },
  { id: 'nsf-proposal', name: 'NSF Proposal', nameZh: 'NSF 基金申请' },
  { id: 'protocol', name: 'Protocol', nameZh: '实验方案' },
];
