// =====================================================================
// Academic dialogs for the Word editor: Footnote, Caption, CrossRef,
// custom Styles, version History, image Crop.
// =====================================================================

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

function Shell({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className={`relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full ${wide ? 'max-w-2xl' : 'max-w-md'} p-5 border border-[var(--border-color)]`}>
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-semibold text-ink-900">{title}</h4>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-5 h-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Footnote
export function FootnoteDialog({ open, initial, onClose, onSave, lang }: {
  open: boolean; initial: string; onClose: () => void; onSave: (text: string) => void; lang: 'en' | 'zh';
}) {
  const [text, setText] = useState(initial);
  useEffect(() => { if (open) setText(initial); }, [open, initial]);
  if (!open) return null;
  return (
    <Shell title={lang === 'zh' ? '脚注' : 'Footnote'} onClose={onClose}>
      <textarea autoFocus rows={4} className="textarea mb-4" value={text} onChange={(e) => setText(e.target.value)}
        placeholder={lang === 'zh' ? '脚注内容…' : 'Footnote text…'} />
      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
        <button onClick={() => { onSave(text); onClose(); }} className="btn-primary text-xs">{lang === 'zh' ? '保存' : 'Save'}</button>
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------- Caption
export function CaptionDialog({ open, kind, initial, onClose, onSave, lang }: {
  open: boolean; kind: 'figure' | 'table'; initial: string; onClose: () => void; onSave: (text: string) => void; lang: 'en' | 'zh';
}) {
  const [text, setText] = useState(initial);
  useEffect(() => { if (open) setText(initial); }, [open, initial]);
  if (!open) return null;
  const label = kind === 'table' ? (lang === 'zh' ? '表格标题' : 'Table caption') : (lang === 'zh' ? '图片标题' : 'Figure caption');
  return (
    <Shell title={label} onClose={onClose}>
      <p className="text-xs text-ink-400 mb-2">
        {lang === 'zh' ? '编号自动更新（图 1、图 2…），双击文档中的标题可再次编辑。' : 'Numbering updates automatically (Figure 1, 2…). Double-click a caption in the document to edit it.'}
      </p>
      <input autoFocus className="input mb-4" value={text} onChange={(e) => setText(e.target.value)}
        placeholder={lang === 'zh' ? '标题文字…' : 'Caption text…'} />
      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
        <button onClick={() => { onSave(text); onClose(); }} className="btn-primary text-xs">{lang === 'zh' ? '插入' : 'Insert'}</button>
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------- CrossRef
export interface CaptionInfo { uid: string; kind: string; num: number; text: string }

export function CrossRefDialog({ open, captions, onClose, onPick, lang }: {
  open: boolean; captions: CaptionInfo[]; onClose: () => void; onPick: (c: CaptionInfo) => void; lang: 'en' | 'zh';
}) {
  if (!open) return null;
  return (
    <Shell title={lang === 'zh' ? '插入交叉引用' : 'Insert Cross-reference'} onClose={onClose}>
      {captions.length === 0 ? (
        <p className="text-sm text-ink-500 mb-4">
          {lang === 'zh' ? '文档中还没有图片/表格标题。先用“插入 → 标题”添加。' : 'No figure/table captions yet. Add one via Insert → Caption first.'}
        </p>
      ) : (
        <div className="max-h-64 overflow-y-auto mb-4 space-y-1">
          {captions.map((c) => (
            <button key={c.uid} onClick={() => { onPick(c); onClose(); }}
              className="w-full text-left px-3 py-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-elevated)] text-sm">
              <span className="font-semibold text-[var(--primary)]">{c.kind === 'table' ? 'Table' : 'Figure'} {c.num}</span>
              <span className="text-ink-600 ml-2">{c.text || (lang === 'zh' ? '（无标题文字）' : '(no caption text)')}</span>
            </button>
          ))}
        </div>
      )}
      <div className="flex justify-end">
        <button onClick={onClose} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------- Styles
export interface ParagraphStyle {
  name: string;
  fontFamily?: string;
  fontSize?: string;
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right' | 'justify';
  lineHeight?: string;
}

export function StylesDialog({ open, onClose, lang, styles, onSaveCurrent, onApply, onDelete }: {
  open: boolean;
  onClose: () => void;
  lang: 'en' | 'zh';
  styles: ParagraphStyle[];
  onSaveCurrent: (name: string) => void;
  onApply: (s: ParagraphStyle) => void;
  onDelete: (name: string) => void;
}) {
  const [name, setName] = useState('');
  if (!open) return null;
  return (
    <Shell title={lang === 'zh' ? '自定义样式' : 'Custom Styles'} onClose={onClose}>
      <div className="flex gap-2 mb-4">
        <input className="input flex-1" value={name} onChange={(e) => setName(e.target.value)}
          placeholder={lang === 'zh' ? '样式名称（保存当前选中文字的格式）' : 'Style name (saves current selection formatting)'} />
        <button
          onClick={() => { if (name.trim()) { onSaveCurrent(name.trim()); setName(''); } }}
          className="btn-primary text-xs shrink-0"
        >
          {lang === 'zh' ? '保存当前' : 'Save current'}
        </button>
      </div>
      {styles.length === 0 ? (
        <p className="text-sm text-ink-500 mb-2">{lang === 'zh' ? '暂无保存的样式。' : 'No saved styles yet.'}</p>
      ) : (
        <div className="max-h-64 overflow-y-auto space-y-1 mb-2">
          {styles.map((s) => (
            <div key={s.name} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border-color)]">
              <span className="flex-1 text-sm font-medium text-ink-900 truncate">{s.name}</span>
              <span className="text-[10px] text-ink-400 truncate">
                {[s.fontFamily, s.fontSize, s.bold ? 'B' : '', s.italic ? 'I' : '', s.align].filter(Boolean).join(' · ')}
              </span>
              <button onClick={() => { onApply(s); onClose(); }} className="btn-secondary text-xs py-1 px-2">
                {lang === 'zh' ? '应用' : 'Apply'}
              </button>
              <button onClick={() => onDelete(s.name)} className="text-ink-300 hover:text-[var(--danger)] text-xs px-1">×</button>
            </div>
          ))}
        </div>
      )}
      <div className="flex justify-end">
        <button onClick={onClose} className="btn-ghost text-xs">{lang === 'zh' ? '关闭' : 'Close'}</button>
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------- History
export interface DocVersion { ts: string; json: string }

export function HistoryDialog({ open, onClose, lang, versions, onRestore }: {
  open: boolean; onClose: () => void; lang: 'en' | 'zh'; versions: DocVersion[]; onRestore: (json: string) => void;
}) {
  if (!open) return null;
  return (
    <Shell title={lang === 'zh' ? '版本历史' : 'Version History'} onClose={onClose}>
      {versions.length === 0 ? (
        <p className="text-sm text-ink-500 mb-2">
          {lang === 'zh' ? '暂无历史版本。每次保存会自动保留一个快照（最多 10 个）。' : 'No versions yet. A snapshot is kept on every save (up to 10).'}
        </p>
      ) : (
        <div className="max-h-72 overflow-y-auto space-y-1 mb-2">
          {[...versions].reverse().map((v, i) => (
            <div key={v.ts + i} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border-color)]">
              <span className="flex-1 text-sm text-ink-900">{new Date(v.ts).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US')}</span>
              <button
                onClick={() => { if (confirm(lang === 'zh' ? '恢复此版本？当前内容将被替换（可先另存为）。' : 'Restore this version? Current content will be replaced.')) { onRestore(v.json); onClose(); } }}
                className="btn-secondary text-xs py-1 px-2"
              >
                {lang === 'zh' ? '恢复' : 'Restore'}
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex justify-end">
        <button onClick={onClose} className="btn-ghost text-xs">{lang === 'zh' ? '关闭' : 'Close'}</button>
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------- Crop
export function CropDialog({ open, src, onClose, onApply, lang }: {
  open: boolean; src: string; onClose: () => void; onApply: (dataUrl: string) => void; lang: 'en' | 'zh';
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => { if (open) setRect(null); }, [open]);
  if (!open) return null;

  const onMouseDown = (e: React.MouseEvent) => {
    const box = imgRef.current?.getBoundingClientRect();
    if (!box) return;
    dragStart.current = { x: e.clientX - box.left, y: e.clientY - box.top };
    setRect({ x: dragStart.current.x, y: dragStart.current.y, w: 0, h: 0 });
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragStart.current) return;
    const box = imgRef.current?.getBoundingClientRect();
    if (!box) return;
    const cx = Math.max(0, Math.min(e.clientX - box.left, box.width));
    const cy = Math.max(0, Math.min(e.clientY - box.top, box.height));
    setRect({
      x: Math.min(dragStart.current.x, cx),
      y: Math.min(dragStart.current.y, cy),
      w: Math.abs(cx - dragStart.current.x),
      h: Math.abs(cy - dragStart.current.y),
    });
  };
  const onMouseUp = () => { dragStart.current = null; };

  const apply = () => {
    const img = imgRef.current;
    if (!img || !rect || rect.w < 5 || rect.h < 5) return;
    const scaleX = img.naturalWidth / img.clientWidth;
    const scaleY = img.naturalHeight / img.clientHeight;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(rect.w * scaleX);
    canvas.height = Math.round(rect.h * scaleY);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, rect.x * scaleX, rect.y * scaleY, rect.w * scaleX, rect.h * scaleY, 0, 0, canvas.width, canvas.height);
    onApply(canvas.toDataURL('image/png'));
    onClose();
  };

  return (
    <Shell title={lang === 'zh' ? '裁剪图片（拖选保留区域）' : 'Crop image (drag to select the area to keep)'} onClose={onClose} wide>
      <div className="relative inline-block max-w-full select-none mb-4" style={{ cursor: 'crosshair' }}>
        <img
          ref={imgRef}
          src={src}
          alt=""
          className="max-w-full max-h-[50vh] block"
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          draggable={false}
        />
        {rect && rect.w > 0 && (
          <div
            className="absolute border-2 border-[var(--primary)] bg-[var(--primary)]/10 pointer-events-none"
            style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
          />
        )}
      </div>
      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
        <button onClick={apply} disabled={!rect || rect.w < 5} className="btn-primary text-xs disabled:opacity-50">
          {lang === 'zh' ? '应用裁剪' : 'Apply crop'}
        </button>
      </div>
    </Shell>
  );
}
