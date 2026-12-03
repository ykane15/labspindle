// =====================================================================
// Save As split button — [Save As][▾] with a format dropdown.
// The native macOS save panel (rfd) flattens dialog filters and shows no
// format picker, so format choice lives in-app: the ▾ menu lists every
// format the editor can write; picking one opens the native panel with
// the right extension pre-filled.
// =====================================================================

import { useState } from 'react';
import { FilePlus, ChevronDown, Check } from 'lucide-react';

export interface SaveFormatOption {
  /** Variant id passed to handleSaveAs (undefined id = primary format). */
  id: string;
  label: string;
  ext: string;
}

export function SaveAsSplitButton({ lang, disabled, onSaveAs, options, currentId }: {
  lang: 'en' | 'zh';
  disabled?: boolean;
  onSaveAs: (variant?: string) => void;
  options: SaveFormatOption[];
  /** Currently active format (marked with a check). */
  currentId?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex shrink-0">
      <button
        onClick={() => onSaveAs()}
        disabled={disabled}
        className="btn-secondary text-xs py-1.5 px-2.5 rounded-r-none"
      >
        <FilePlus className="w-3.5 h-3.5" /> {lang === 'zh' ? '另存为' : 'Save As'}
      </button>
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        className="btn-secondary text-xs py-1.5 px-1.5 rounded-l-none border-l-0"
        title={lang === 'zh' ? '选择保存格式' : 'Choose save format'}
        aria-label={lang === 'zh' ? '选择保存格式' : 'Choose save format'}
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-50 w-64 max-h-72 overflow-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] shadow-xl py-1">
            <p className="px-3 py-1 text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
              {lang === 'zh' ? '选择格式' : 'Choose format'}
            </p>
            {options.map((o) => (
              <button
                key={o.id}
                onClick={() => { setOpen(false); onSaveAs(o.id); }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <span className="w-4 shrink-0">
                  {currentId === o.id && <Check className="w-3 h-3 text-[var(--primary)]" />}
                </span>
                <span className="flex-1 truncate">{o.label}</span>
                <span className="text-[var(--text-muted)] shrink-0">.{o.ext}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </span>
  );
}
