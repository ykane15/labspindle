// =====================================================================
// Bilingual confirmation dialog shown when closing an editor with unsaved
// changes. Replaces any browser window.confirm/window.prompt usage.
// =====================================================================

import { AlertTriangle, X } from 'lucide-react';

interface Props {
  open: boolean;
  lang: 'en' | 'zh';
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

export function DirtyConfirmDialog({ open, lang, onSave, onDiscard, onCancel }: Props) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/60" onClick={onCancel} />
      <div className="relative bg-[var(--bg-card)] rounded-xl shadow-2xl w-full max-w-sm p-6 border border-[var(--border-color)]">
        <div className="flex items-start gap-4 mb-4">
          <div className="shrink-0 w-10 h-10 rounded-full bg-[var(--warning-soft)] flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-[var(--warning)]" />
          </div>
          <div>
            <h4 className="font-semibold text-[var(--text-primary)]">
              {lang === 'zh' ? '是否保存更改？' : 'Save changes?'}
            </h4>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              {lang === 'zh'
                ? '关闭前未保存的更改将丢失。'
                : 'Unsaved changes will be lost if you close without saving.'}
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn-ghost text-xs py-2">
            {lang === 'zh' ? '取消' : 'Cancel'}
          </button>
          <button type="button" onClick={onDiscard} className="btn-secondary text-xs py-2">
            {lang === 'zh' ? '不保存' : "Don't Save"}
          </button>
          <button type="button" onClick={onSave} className="btn-primary text-xs py-2">
            {lang === 'zh' ? '保存' : 'Save'}
          </button>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="absolute top-3 right-3 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
