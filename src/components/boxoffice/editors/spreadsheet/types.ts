// =====================================================================
// Spreadsheet editor shared tab/sidebar types
// =====================================================================

import type { IWorkbookData } from '@univerjs/presets';

export type SidebarId = 'chart' | 'stats' | 'metadata' | 'pivot' | null;

export interface SpreadsheetMetadata {
  images?: { id: string; dataUrl: string; x: number; y: number; width: number; height: number }[];
  validation?: Record<string, { type: string; criteria: string; value?: string }>;
  pageLayout?: {
    printArea?: string;
    orientation?: 'portrait' | 'landscape';
    margins?: { top: number; right: number; bottom: number; left: number };
    fitToWidth?: number;
    fitToHeight?: number;
    scale?: number;
  };
  namedRanges?: Record<string, string>;
  comments?: Record<string, string[]>;
  protected?: boolean;
  trackChanges?: boolean;
  autoFilter?: boolean;
  rowGroups?: string[];
  view?: {
    mode?: 'normal' | 'pageBreak' | 'formula';
    zoom?: number;
    freeze?: { r: number; c: number };
    showGridlines?: boolean;
    showHeadings?: boolean;
  };
  tags?: Record<string, { type: 'project' | 'meeting'; id: number; label: string }>;
}

export interface TabProps {
  univerAPIRef: React.MutableRefObject<any>;
  workbookRef: React.MutableRefObject<any>;
  getWorkbookData: () => IWorkbookData;
  setupUniver: (data: IWorkbookData) => void;
  activeCellRef: React.MutableRefObject<string>;
  metadata: SpreadsheetMetadata;
  setMetadata: React.Dispatch<React.SetStateAction<SpreadsheetMetadata>>;
  setActiveSidebar: (id: SidebarId) => void;
  showNotice: (msg: string) => void;
  lang: 'en' | 'zh';
  containerRef: React.RefObject<HTMLDivElement | null>;
}
