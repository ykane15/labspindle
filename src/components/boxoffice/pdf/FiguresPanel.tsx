// =====================================================================
// BoxOffice PDF Tools — Figures tab
// Retrieve figures/images from a PDF: extract embedded raster images at
// native resolution, or snap a page region at high DPI (for vector
// figures). Built for reusing paper figures in slides & proposals.
// =====================================================================

import { useEffect, useRef, useState } from 'react';
import {
  Image as ImageIcon, Save, Download, Crop, X, Loader2, Eye, EyeOff,
} from 'lucide-react';
import JSZip from 'jszip';
import { extractFigures, renderPageCanvas, dataUrlToBytes, type ExtractedFigure } from '@/lib/pdf/images';
import { saveFile } from '@/lib/tauri';

export interface FigureSource {
  name: string;
  bytes: Uint8Array;
  pageCount: number;
}

const MIN_DIM = 150;

export function FiguresPanel({ sources, lang }: { sources: FigureSource[]; lang: 'en' | 'zh' }) {
  const [figs, setFigs] = useState<ExtractedFigure[] | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [showSmall, setShowSmall] = useState(false);
  const [snap, setSnap] = useState<{ srcIdx: number; page: number } | null>(null);
  const [snapPage, setSnapPage] = useState(1);
  const [snapSrc, setSnapSrc] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setProgress(lang === 'zh' ? '正在提取图片…' : 'Extracting images…');
      const all: ExtractedFigure[] = [];
      for (let s = 0; s < sources.length; s++) {
        try {
          const found = await extractFigures(sources[s].bytes, s, (d, t) => {
            if (!cancelled) {
              setProgress(lang === 'zh'
                ? `正在提取图片（${sources[s].name} ${d}/${t}）…`
                : `Extracting images (${sources[s].name} ${d}/${t})…`);
            }
          });
          all.push(...found);
        } catch {
          // source failed — continue with others
        }
      }
      if (!cancelled) {
        setFigs(all);
        setProgress(null);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sources, lang]);

  const visible = (figs || []).filter((f) => showSmall || Math.min(f.width, f.height) >= MIN_DIM);
  const hiddenCount = (figs || []).length - visible.length;
  const base = (sources[0]?.name || 'document').replace(/\.pdf$/i, '');

  const saveOne = async (f: ExtractedFigure) => {
    const name = sources.length > 1
      ? `${sources[f.sourceIdx].name.replace(/\.pdf$/i, '')}-p${f.page}-fig${f.num}.png`
      : `${base}-p${f.page}-fig${f.num}.png`;
    await saveFile(name, dataUrlToBytes(f.dataUrl), [{ name: 'PNG', extensions: ['png'] }]);
  };

  const saveAll = async () => {
    if (visible.length === 0) return;
    const zip = new JSZip();
    for (const f of visible) {
      const src = sources.length > 1 ? sources[f.sourceIdx].name.replace(/\.pdf$/i, '') + '-' : '';
      zip.file(`${src}${base}-p${f.page}-fig${f.num}.png`, dataUrlToBytes(f.dataUrl));
    }
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    await saveFile(`${base}-figures.zip`, bytes, [{ name: 'ZIP', extensions: ['zip'] }]);
  };

  return (
    <div className="flex-1 min-h-0 overflow-auto p-4">
      {/* Header row */}
      <div className="flex items-center gap-3 mb-3 flex-wrap">
        <span className="text-sm font-semibold text-[var(--text-primary)]">
          {lang === 'zh' ? '提取的图片' : 'Extracted images'}
          {figs && (
            <span className="ml-2 text-xs font-normal text-[var(--text-muted)]">
              {visible.length}{lang === 'zh' ? ' 张' : ''}
              {hiddenCount > 0 && (lang === 'zh' ? `（隐藏 ${hiddenCount} 张小图）` : ` (${hiddenCount} small hidden)`)}
            </span>
          )}
        </span>
        <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={showSmall}
            onChange={(e) => setShowSmall(e.target.checked)}
            className="accent-[var(--cat-red)]"
          />
          {showSmall ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          {lang === 'zh' ? `显示小图（<${MIN_DIM}px）` : `Show small (<${MIN_DIM}px)`}
        </label>
        <button onClick={saveAll} disabled={visible.length === 0} className="btn-secondary text-xs py-1.5 px-3 disabled:opacity-40">
          <Download className="w-3.5 h-3.5" />
          {lang === 'zh' ? '全部保存 (ZIP)' : 'Save all (ZIP)'}
        </button>
        <span className="flex-1" />
        {/* Region snap launcher */}
        <span className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
          <Crop className="w-3.5 h-3.5" style={{ color: 'var(--cat-red)' }} />
          {lang === 'zh' ? '区域截图:' : 'Snap region:'}
          {sources.length > 1 && (
            <select className="select text-xs py-1 w-32" value={snapSrc} onChange={(e) => { setSnapSrc(Number(e.target.value)); setSnapPage(1); }}>
              {sources.map((s, i) => <option key={i} value={i}>{s.name}</option>)}
            </select>
          )}
          <select className="select text-xs py-1 w-20" value={snapPage} onChange={(e) => setSnapPage(Number(e.target.value))}>
            {Array.from({ length: sources[snapSrc]?.pageCount || 1 }, (_, i) => (
              <option key={i + 1} value={i + 1}>{lang === 'zh' ? `第${i + 1}页` : `p.${i + 1}`}</option>
            ))}
          </select>
          <button onClick={() => setSnap({ srcIdx: snapSrc, page: snapPage })} className="btn-secondary text-xs py-1.5 px-3">
            {lang === 'zh' ? '打开截图' : 'Open snap'}
          </button>
        </span>
      </div>

      <p className="text-[11px] text-[var(--text-muted)] mb-3">
        {lang === 'zh'
          ? '位图图片可直接提取；矢量图（图表、曲线）没有内嵌图片，请用“区域截图”以高分辨率截取。'
          : 'Raster images extract directly. Vector figures (charts, plots) have no embedded image — use “Snap region” to capture them at high DPI.'}
      </p>

      {progress && (
        <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)] py-8 justify-center">
          <Loader2 className="w-4 h-4 animate-spin" /> {progress}
        </div>
      )}

      {!progress && figs && visible.length === 0 && (
        <div className="empty-state max-w-md mx-auto mt-6">
          <div className="empty-state-icon"><ImageIcon className="w-6 h-6" /></div>
          <p className="text-sm text-[var(--text-secondary)]">
            {lang === 'zh'
              ? '此 PDF 中没有可提取的位图图片。矢量图请使用右上角“区域截图”。'
              : 'No extractable raster images in this PDF. For vector figures use “Snap region” (top right).'}
          </p>
        </div>
      )}

      {/* Figure grid */}
      <div className="flex flex-wrap gap-3">
        {visible.map((f, i) => (
          <div
            key={`${f.sourceIdx}-${f.page}-${f.num}-${i}`}
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-2 w-44"
          >
            <div className="h-32 flex items-center justify-center overflow-hidden rounded bg-white mb-2">
              <img src={f.dataUrl} alt={`fig ${f.num} p${f.page}`} className="max-w-full max-h-full object-contain" />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] text-[var(--text-muted)] truncate">
                {sources.length > 1 ? `${sources[f.sourceIdx].name.slice(0, 8)}… · ` : ''}p{f.page} · {f.width}×{f.height}
              </span>
              <button
                onClick={() => saveOne(f)}
                className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
                title={lang === 'zh' ? '保存为 PNG' : 'Save as PNG'}
              >
                <Save className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {snap && (
        <SnapModal
          source={sources[snap.srcIdx]}
          page={snap.page}
          lang={lang}
          onClose={() => setSnap(null)}
        />
      )}
    </div>
  );
}

/** High-DPI page region snapshot: render a page, drag a rectangle, save as PNG. */
function SnapModal({ source, page, lang, onClose }: {
  source: FigureSource;
  page: number;
  lang: 'en' | 'zh';
  onClose: () => void;
}) {
  const [dpi, setDpi] = useState(300);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [sel, setSel] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ x0: number; y0: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setImgUrl(null);
    setSel(null);
    (async () => {
      const canvas = await renderPageCanvas(source.bytes, page, dpi / 72);
      if (cancelled) return;
      canvasRef.current = canvas;
      setImgUrl(canvas.toDataURL('image/png'));
    })();
    return () => { cancelled = true; };
  }, [source, page, dpi]);

  const relPos = (e: React.MouseEvent) => {
    const box = boxRef.current!.getBoundingClientRect();
    return {
      x: Math.min(Math.max(e.clientX - box.left, 0), box.width),
      y: Math.min(Math.max(e.clientY - box.top, 0), box.height),
    };
  };

  const onDown = (e: React.MouseEvent) => {
    const { x, y } = relPos(e);
    dragRef.current = { x0: x, y0: y };
    setSel({ x, y, w: 0, h: 0 });
  };
  const onMove = (e: React.MouseEvent) => {
    if (!dragRef.current) return;
    const { x, y } = relPos(e);
    const { x0, y0 } = dragRef.current;
    setSel({
      x: Math.min(x0, x),
      y: Math.min(y0, y),
      w: Math.abs(x - x0),
      h: Math.abs(y - y0),
    });
  };
  const onUp = () => { dragRef.current = null; };

  const saveSnap = async () => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box || !sel || sel.w < 4 || sel.h < 4) return;
    setSaving(true);
    try {
      const scaleX = canvas.width / box.clientWidth;
      const scaleY = canvas.height / box.clientHeight;
      const crop = document.createElement('canvas');
      crop.width = Math.round(sel.w * scaleX);
      crop.height = Math.round(sel.h * scaleY);
      crop.getContext('2d')!.drawImage(
        canvas,
        Math.round(sel.x * scaleX), Math.round(sel.y * scaleY), crop.width, crop.height,
        0, 0, crop.width, crop.height,
      );
      const base = source.name.replace(/\.pdf$/i, '');
      await saveFile(`${base}-p${page}-snap.png`, dataUrlToBytes(crop.toDataURL('image/png')), [{ name: 'PNG', extensions: ['png'] }]);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/60" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-4xl max-h-full flex flex-col border border-[var(--border-color)]">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-color)]">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {lang === 'zh' ? `区域截图 — 第 ${page} 页` : `Snap region — page ${page}`}
          </h3>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              DPI
              <select className="select text-xs py-1 w-20" value={dpi} onChange={(e) => setDpi(Number(e.target.value))}>
                <option value={150}>150</option>
                <option value={300}>300</option>
                <option value={600}>600</option>
              </select>
            </label>
            <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-auto p-4 flex justify-center bg-[var(--bg-page)]">
          {!imgUrl ? (
            <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)] py-16">
              <Loader2 className="w-4 h-4 animate-spin" />
              {lang === 'zh' ? '正在渲染页面…' : 'Rendering page…'}
            </div>
          ) : (
            <div
              ref={boxRef}
              className="relative inline-block cursor-crosshair select-none self-start"
              onMouseDown={onDown}
              onMouseMove={onMove}
              onMouseUp={onUp}
              onMouseLeave={onUp}
            >
              <img src={imgUrl} alt={`page ${page}`} className="max-w-full block" draggable={false} />
              {sel && sel.w > 0 && sel.h > 0 && (
                <div
                  className="absolute border-2 pointer-events-none"
                  style={{
                    left: sel.x,
                    top: sel.y,
                    width: sel.w,
                    height: sel.h,
                    borderColor: 'var(--cat-red)',
                    backgroundColor: 'color-mix(in srgb, var(--cat-red) 12%, transparent)',
                  }}
                />
              )}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between px-5 py-3 border-t border-[var(--border-color)]">
          <span className="text-xs text-[var(--text-muted)]">
            {lang === 'zh' ? '在页面上拖动框选图形区域' : 'Drag a rectangle around the figure'}
          </span>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn-ghost text-xs py-2">
              {lang === 'zh' ? '取消' : 'Cancel'}
            </button>
            <button
              onClick={saveSnap}
              disabled={!sel || sel.w < 4 || sel.h < 4 || saving || !imgUrl}
              className="btn-primary text-xs py-2 disabled:opacity-40"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {lang === 'zh' ? '保存 PNG' : 'Save PNG'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
