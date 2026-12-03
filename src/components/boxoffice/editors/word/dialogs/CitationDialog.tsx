// =====================================================================
// BoxOffice Word Editor — Citation Dialog
// =====================================================================

import { useState } from 'react';
import { X, Quote } from 'lucide-react';
import { useStore } from '@/stores';
import type { Editor } from '@tiptap/react';
import { CITATION_STYLES } from '../citation/styles';

interface Props {
  editor: Editor | null;
  open: boolean;
  onClose: () => void;
  lang: 'en' | 'zh';
  citationStyle: string;
  setCitationStyle: (s: string) => void;
}

export function CitationDialog({ editor, open, onClose, lang, citationStyle, setCitationStyle }: Props) {
  const literature = useStore((s) => s.literature);
  const [search, setSearch] = useState('');

  if (!open) return null;

  const filtered = literature.filter((l) => {
    const q = search.toLowerCase();
    return (
      l.title.toLowerCase().includes(q) ||
      l.authors.toLowerCase().includes(q) ||
      l.journal.toLowerCase().includes(q) ||
      l.doi.toLowerCase().includes(q)
    );
  });

  const insert = (id: number) => {
    if (!editor) return;
    editor.chain().focus().addCitation(id, citationStyle).run();
    onClose();
    setSearch('');
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-lg p-5 border border-[var(--border-color)] flex flex-col max-h-[80vh]">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-semibold text-ink-900">{lang === 'zh' ? '插入引用' : 'Insert Citation'}</h4>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-4 h-4" /></button>
        </div>
        <div className="flex gap-2 mb-3">
          <input
            className="input flex-1"
            placeholder={lang === 'zh' ? '搜索文献...' : 'Search literature...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="select w-32" value={citationStyle} onChange={(e) => setCitationStyle(e.target.value)}>
            {CITATION_STYLES.map((s) => (
              <option key={s.id} value={s.id}>{lang === 'zh' ? s.nameZh : s.name}</option>
            ))}
          </select>
        </div>
        <div className="flex-1 overflow-y-auto border border-[var(--border-color)] rounded-md">
          {filtered.length === 0 ? (
            <div className="p-4 text-sm text-ink-500 text-center">{lang === 'zh' ? '无匹配文献' : 'No matching literature'}</div>
          ) : (
            <ul className="divide-y divide-[var(--border-color)]">
              {filtered.map((l) => (
                <li key={l.id}>
                  <button
                    onClick={() => insert(l.id)}
                    className="w-full text-left p-3 hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <div className="flex items-start gap-2">
                      <Quote className="w-4 h-4 text-spindle-500 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink-900 truncate">{l.title}</p>
                        <p className="text-xs text-ink-500 truncate">{l.authors} · {l.journal} · {l.year}</p>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex justify-end mt-4">
          <button onClick={onClose} className="btn-ghost text-xs">{lang === 'zh' ? '关闭' : 'Close'}</button>
        </div>
      </div>
    </div>
  );
}
