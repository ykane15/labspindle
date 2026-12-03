// =====================================================================
// BoxOffice — tab bar for open documents (M5g)
// =====================================================================

import type { Protocol, DocType } from '@/types';
import {
  FileText, FileCode, File as FileIcon, FlaskConical, FileSpreadsheet, Presentation, LayoutGrid, FileDigit, TerminalSquare,
  X, Maximize2, Circle, Plus,
} from 'lucide-react';

export interface OpenTab {
  id: string;
  protocol: Protocol;
  dirty?: boolean;
  isLibrary?: boolean;
  isPdfTools?: boolean;
  isTerminal?: boolean;
}

const DOC_ICON: Record<DocType, typeof FileText> = {
  word: FileText,
  markdown: FlaskConical,
  text: FileIcon,
  python: FileCode,
  code: FileCode,
  spreadsheet: FileSpreadsheet,
  slides: Presentation,
};

interface DocumentTabsProps {
  tabs: OpenTab[];
  activeTabId: string | null;
  lang: 'en' | 'zh';
  onActivate: (tabId: string) => void;
  onClose: (tabId: string) => void;
  onPopOut?: (tabId: string) => void;
  onNew?: () => void;
}

export function DocumentTabs({ tabs, activeTabId, lang, onActivate, onClose, onPopOut, onNew }: DocumentTabsProps) {
  if (tabs.length === 0) return null;

  return (
    <div className="sticky top-0 z-[60] flex items-end gap-1 px-2 pt-2 pb-0 bg-[var(--bg-page)] border-b border-[var(--border-color)] overflow-x-auto">
      {onNew && (
        <button
          onClick={onNew}
          className="flex items-center justify-center gap-1 px-2 py-2 mb-0 rounded-t-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] border border-transparent hover:border-[var(--border-color)] shrink-0"
          title={lang === 'zh' ? '新建文档' : 'New document'}
        >
          <Plus className="w-4 h-4" />
        </button>
      )}
      {tabs.map((tab) => {
        const Icon = tab.isLibrary ? LayoutGrid : tab.isPdfTools ? FileDigit : tab.isTerminal ? TerminalSquare : DOC_ICON[tab.protocol.docType || 'markdown'];
        const active = activeTabId === tab.id;
        return (
          <div
            key={tab.id}
            onClick={() => onActivate(tab.id)}
            className={[
              'group flex items-center gap-2 min-w-[140px] max-w-[220px] px-3 py-2 rounded-t-lg border-t border-x cursor-pointer select-none transition-colors',
              active
                ? 'bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-primary)]'
                : 'bg-[var(--bg-elevated)] border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:border-[var(--border-color)]',
            ].join(' ')}
            title={tab.protocol.filePath || tab.protocol.title}
          >
            <Icon
              className="w-3.5 h-3.5 shrink-0"
              style={tab.isPdfTools ? { color: 'var(--cat-red)' } : tab.isTerminal ? { color: 'var(--cat-cyan)' } : undefined}
            />
            <span className="flex-1 truncate text-sm">{tab.protocol.title}</span>
            {tab.dirty && <Circle className="w-2 h-2 fill-[var(--warning)] text-[var(--warning)] shrink-0" />}
            {!tab.isLibrary && !tab.isPdfTools && !tab.isTerminal && onPopOut && (
              <button
                onClick={(e) => { e.stopPropagation(); onPopOut(tab.id); }}
                className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                title={lang === 'zh' ? '弹出窗口' : 'Pop out'}
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            )}
            {!tab.isLibrary && (
              <button
                onClick={(e) => { e.stopPropagation(); onClose(tab.id); }}
                className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                title={lang === 'zh' ? '关闭标签页' : 'Close tab'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
