// =====================================================================
// BoxOffice Word Editor — Find / Replace Dialog
// =====================================================================

import { useState, useRef } from 'react';
import { X, Search, Replace, ReplaceAll } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  lang: 'en' | 'zh';
}

export function FindReplaceDialog({ open, onClose, lang }: Props) {
  const [find, setFind] = useState('');
  const [replace, setReplace] = useState('');
  const [regex, setRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const findRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const makeRegex = () => {
    try {
      const flags = caseSensitive ? 'g' : 'gi';
      return regex ? new RegExp(find, flags) : new RegExp(escapeRegExp(find), flags);
    } catch {
      return null;
    }
  };

  const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const handleFindNext = () => {
    if (!find) return;
    const r = makeRegex();
    if (!r) return;
    (window as any).find(find, !caseSensitive, false, true, false, true, false);
  };

  const handleReplace = () => {
    if (!find) return;
    const selection = window.getSelection();
    const text = selection?.toString() ?? '';
    const r = makeRegex();
    if (!r) return;
    if (text && r.test(text)) {
      document.execCommand('insertText', false, replace);
    } else {
      handleFindNext();
    }
  };

  const handleReplaceAll = () => {
    if (!find) return;
    const r = makeRegex();
    if (!r) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    for (const node of nodes) {
      if (node.textContent) {
        node.textContent = node.textContent.replace(r, replace);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-md p-5 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-semibold text-ink-900">
            {lang === 'zh' ? '查找和替换' : 'Find and Replace'}
          </h4>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-4 h-4" /></button>
        </div>
        <label className="label">{lang === 'zh' ? '查找' : 'Find'}</label>
        <input ref={findRef} className="input mb-3" value={find} onChange={(e) => setFind(e.target.value)} />
        <label className="label">{lang === 'zh' ? '替换为' : 'Replace with'}</label>
        <input className="input mb-3" value={replace} onChange={(e) => setReplace(e.target.value)} />
        <div className="flex gap-4 mb-4 text-sm text-ink-600">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={regex} onChange={(e) => setRegex(e.target.checked)} className="accent-spindle-600" />
            {lang === 'zh' ? '正则表达式' : 'Regex'}
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} className="accent-spindle-600" />
            {lang === 'zh' ? '区分大小写' : 'Case sensitive'}
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="btn-ghost text-xs">{lang === 'zh' ? '关闭' : 'Close'}</button>
          <button onClick={handleFindNext} disabled={!find} className="btn-secondary text-xs"><Search className="w-3.5 h-3.5" /> {lang === 'zh' ? '查找下一个' : 'Find Next'}</button>
          <button onClick={handleReplace} disabled={!find} className="btn-secondary text-xs"><Replace className="w-3.5 h-3.5" /> {lang === 'zh' ? '替换' : 'Replace'}</button>
          <button onClick={handleReplaceAll} disabled={!find} className="btn-primary text-xs"><ReplaceAll className="w-3.5 h-3.5" /> {lang === 'zh' ? '全部替换' : 'Replace All'}</button>
        </div>
      </div>
    </div>
  );
}
