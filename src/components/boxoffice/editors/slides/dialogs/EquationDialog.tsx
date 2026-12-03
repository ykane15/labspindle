// =====================================================================
// BoxOffice Slides — Equation dialog
// =====================================================================

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import type { SlideElement } from '../types';
import { CANVAS_W, CANVAS_H } from '../types';
import { genId } from '../utils';

interface Props {
  lang: 'en' | 'zh';
  onInsert: (el: SlideElement) => void;
  onClose: () => void;
}

export function EquationDialog({ lang, onInsert, onClose }: Props) {
  const [latex, setLatex] = useState('E = mc^2');
  const [error, setError] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!previewRef.current) return;
    try {
      katex.render(latex, previewRef.current, { throwOnError: true, displayMode: true });
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Render error');
    }
  }, [latex]);

  const handleInsert = async () => {
    if (!previewRef.current) return;
    try {
      const svg = await katexToSvgDataUrl(latex);
      const el: SlideElement = {
        id: genId(),
        type: 'equation',
        x: CANVAS_W / 2 - 120,
        y: CANVAS_H / 2 - 40,
        w: 240,
        h: 80,
        content: latex,
        src: svg,
        style: { color: '#0f172a' },
      };
      onInsert(el);
      onClose();
    } catch {
      setError(lang === 'zh' ? '无法生成公式图片' : 'Could not generate equation image');
    }
  };

  const t = {
    title: lang === 'zh' ? '插入公式' : 'Insert Equation',
    latex: lang === 'zh' ? 'LaTeX' : 'LaTeX',
    preview: lang === 'zh' ? '预览' : 'Preview',
    insert: lang === 'zh' ? '插入' : 'Insert',
    cancel: lang === 'zh' ? '取消' : 'Cancel',
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-lg p-5 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-semibold text-ink-900">{t.title}</h4>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-4 h-4" /></button>
        </div>
        <label className="label">{t.latex}</label>
        <input
          className="input mb-3"
          value={latex}
          onChange={(e) => setLatex(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleInsert(); }}
        />
        <label className="label">{t.preview}</label>
        <div className="border border-[var(--border-color)] rounded p-4 min-h-[80px] overflow-auto bg-[var(--bg-page)]">
          <div ref={previewRef} />
        </div>
        {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="btn-ghost text-xs">{t.cancel}</button>
          <button onClick={handleInsert} className="btn-primary text-xs">{t.insert}</button>
        </div>
      </div>
    </div>
  );
}

async function katexToSvgDataUrl(latex: string): Promise<string> {
  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-9999px';
  wrapper.style.top = '0';
  wrapper.style.visibility = 'hidden';
  document.body.appendChild(wrapper);
  try {
    katex.render(latex, wrapper, { throwOnError: true, displayMode: true });
    const svg = wrapper.querySelector('svg') as SVGSVGElement | null;
    if (!svg) throw new Error('No SVG rendered');
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);
    return `data:image/svg+xml;utf8,${encodeURIComponent(svgStr)}`;
  } finally {
    wrapper.remove();
  }
}
