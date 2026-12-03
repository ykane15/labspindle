// =====================================================================
// BoxOffice Word Editor — Equation Dialog
// =====================================================================

import { useState, useMemo } from 'react';
import { X } from 'lucide-react';
import katex from 'katex';
import type { Editor } from '@tiptap/react';

interface Props {
  editor: Editor | null;
  open: boolean;
  onClose: () => void;
  lang: 'en' | 'zh';
}

export function EquationDialog({ editor, open, onClose, lang }: Props) {
  const [latex, setLatex] = useState('');
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => {
    if (!latex.trim()) return '';
    try {
      const html = katex.renderToString(latex, { throwOnError: true, displayMode: false });
      setError(null);
      return html;
    } catch (err: any) {
      setError(err.message || String(err));
      return '';
    }
  }, [latex]);

  if (!open) return null;

  const insertInline = () => {
    if (!editor || !latex.trim()) return;
    editor.chain().focus().insertContent(`$${latex.trim()}$`).run();
    onClose();
    setLatex('');
  };

  const insertBlock = () => {
    if (!editor || !latex.trim()) return;
    editor.chain().focus().insertContent(`$$${latex.trim()}$$`).run();
    onClose();
    setLatex('');
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-lg p-5 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-semibold text-ink-900">{lang === 'zh' ? '插入公式' : 'Insert Equation'}</h4>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-4 h-4" /></button>
        </div>
        <label className="label">LaTeX</label>
        <textarea
          className="textarea font-mono h-28 mb-3"
          value={latex}
          onChange={(e) => setLatex(e.target.value)}
          placeholder={lang === 'zh' ? '输入 LaTeX...' : 'Type LaTeX...'}
        />
        <label className="label">{lang === 'zh' ? '预览' : 'Preview'}</label>
        <div className="min-h-[60px] p-3 rounded-md border border-[var(--border-color)] bg-white text-ink-900 mb-4 overflow-x-auto">
          {preview ? <div dangerouslySetInnerHTML={{ __html: preview }} /> : <span className="text-ink-400 text-sm">{error || (lang === 'zh' ? '预览将显示在这里' : 'Preview will appear here')}</span>}
        </div>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="btn-ghost text-xs">{lang === 'zh' ? '关闭' : 'Close'}</button>
          <button onClick={insertInline} disabled={!latex.trim()} className="btn-secondary text-xs">{lang === 'zh' ? '插入行内公式' : 'Insert Inline'}</button>
          <button onClick={insertBlock} disabled={!latex.trim()} className="btn-primary text-xs">{lang === 'zh' ? '插入块级公式' : 'Insert Block'}</button>
        </div>
      </div>
    </div>
  );
}
