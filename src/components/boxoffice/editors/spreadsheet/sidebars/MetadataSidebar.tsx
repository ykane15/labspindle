// =====================================================================
// Metadata & tagging sidebar
// =====================================================================

import { X, Tag } from 'lucide-react';
import type { Project, Meeting } from '@/types';
import type { SpreadsheetMetadata } from '../types';

interface MetadataSidebarProps {
  metadata: SpreadsheetMetadata;
  setMetadata: React.Dispatch<React.SetStateAction<SpreadsheetMetadata>>;
  projects: Project[];
  meetings: Meeting[];
  activeCellRef: string;
  lang: 'en' | 'zh';
  onClose: () => void;
}

export function MetadataSidebar({
  metadata,
  setMetadata,
  projects,
  meetings,
  activeCellRef,
  lang,
  onClose,
}: MetadataSidebarProps) {
  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);

  const tagRange = (type: 'project' | 'meeting', id: number, label: string) => {
    const ref = activeCellRef || 'A1';
    setMetadata((prev) => ({
      ...prev,
      tags: {
        ...(prev.tags || {}),
        [ref]: { type, id, label },
      },
    }));
  };

  return (
    <div className="spreadsheet-sidebar flex flex-col h-full">
      <div className="flex items-center justify-between p-3 border-b border-[var(--border-color)]">
        <h4 className="text-sm font-semibold">{t('Metadata & Tags', '元数据与标签')}</h4>
        <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"><X className="w-4 h-4" /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <div>
          <label className="label text-xs">{t('Active cell / range', '当前单元格/区域')}</label>
          <div className="text-xs font-mono text-[var(--text-secondary)] bg-[var(--bg-elevated)] px-2 py-1 rounded">{activeCellRef || 'A1'}</div>
        </div>

        <div>
          <label className="label text-xs">{t('Tag with Project', '关联项目')}</label>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {projects.length === 0 && <div className="text-xs text-[var(--text-muted)]">{t('No projects', '无项目')}</div>}
            {projects.map((p) => (
              <button
                key={`p-${p.id}`}
                onClick={() => tagRange('project', p.id, p.title)}
                className="w-full text-left text-xs px-2 py-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] truncate"
              >
                <Tag className="w-3 h-3 inline mr-1" /> {p.title}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label text-xs">{t('Tag with Meeting', '关联会议')}</label>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {meetings.length === 0 && <div className="text-xs text-[var(--text-muted)]">{t('No meetings', '无会议')}</div>}
            {meetings.map((m) => (
              <button
                key={`m-${m.id}`}
                onClick={() => tagRange('meeting', m.id, `${m.person} (${m.date})`)}
                className="w-full text-left text-xs px-2 py-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] truncate"
              >
                <Tag className="w-3 h-3 inline mr-1" /> {m.person} — {m.date}
              </button>
            ))}
          </div>
        </div>

        {metadata.tags && Object.keys(metadata.tags).length > 0 && (
          <div>
            <label className="label text-xs">{t('Current tags', '当前标签')}</label>
            <div className="space-y-1">
              {Object.entries(metadata.tags).map(([ref, tag]) => (
                <div key={ref} className="text-xs flex justify-between gap-2">
                  <span className="font-mono text-[var(--text-muted)]">{ref}</span>
                  <span className="text-[var(--text-secondary)] truncate">{tag.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
