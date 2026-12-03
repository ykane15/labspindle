// =====================================================================
// BoxOffice Word Editor — Journal Preset Dialog
// =====================================================================

import { X } from 'lucide-react';
import type { Editor } from '@tiptap/react';
import { JOURNAL_OPTIONS, applyJournalPreset, type JournalId, type LayoutConfig } from '../presets/journalFormats';

interface Props {
  editor: Editor | null;
  open: boolean;
  onClose: () => void;
  lang: 'en' | 'zh';
  setLayoutConfig: (cfg: LayoutConfig | ((prev: LayoutConfig) => LayoutConfig)) => void;
}

export function JournalPresetDialog({ editor, open, onClose, lang, setLayoutConfig }: Props) {
  if (!open) return null;

  const select = (id: JournalId) => {
    applyJournalPreset(id, setLayoutConfig, editor);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-2xl p-5 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-semibold text-ink-900">{lang === 'zh' ? '期刊/基金预设' : 'Journal / Grant Preset'}</h4>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {JOURNAL_OPTIONS.map((j) => (
            <button
              key={j.id}
              onClick={() => select(j.id)}
              className="card p-4 text-left hover:border-spindle-400 transition-colors"
            >
              <p className="font-semibold text-ink-900 text-sm">{lang === 'zh' ? j.nameZh : j.name}</p>
              <p className="text-xs text-ink-500 mt-1">{lang === 'zh' ? '应用格式预设' : 'Apply formatting preset'}</p>
            </button>
          ))}
        </div>
        <div className="flex justify-end mt-4">
          <button onClick={onClose} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
        </div>
      </div>
    </div>
  );
}
