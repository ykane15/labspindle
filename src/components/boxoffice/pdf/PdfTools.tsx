// =====================================================================
// BoxOffice — PDF Tools workspace
// Open / merge / reorder / rotate / delete / extract pages, stamp text
// or images, and save the result as a new PDF. All processing is local
// (pdf-lib + pdfjs); nothing leaves the device.
// =====================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  FileDigit, FolderOpen, Merge, Save, Trash2, RotateCcw, RotateCw,
  ChevronLeft, ChevronRight, FileOutput, Type, Image as ImageIcon, X, Loader2, Undo2, Scissors, Images,
  ScanLine, Wand2,
} from 'lucide-react';
import JSZip from 'jszip';
import { buildPdf, pdfInfo, type PageRef, type StampPosition, type TextStamp, type ImageStamp } from '@/lib/pdf/tools';
import { detectSkewAngle } from '@/lib/pdf/deskew';
import { isTauri, saveFile } from '@/lib/tauri';
import { FiguresPanel } from './FiguresPanel';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface SourceDoc {
  name: string;
  bytes: Uint8Array;
  pageCount: number;
  /** dataURL thumbnails, one per source page; null until rendered (or if rendering failed). */
  thumbs: (string | null)[];
  /** width/height ratio per source page (unrotated). */
  ratios: number[];
}

interface UiPage extends PageRef {
  key: string;
}

const THUMB_W = 140;

/**
 * Render page previews in the background, updating state page by page.
 * Rendering is best-effort: a failed page keeps a null thumb (placeholder
 * tile) and never blocks the actual PDF functions, which only need bytes.
 */
async function renderThumbsProgressive(
  bytes: Uint8Array,
  srcIdx: number,
  setSources: React.Dispatch<React.SetStateAction<SourceDoc[]>>,
  onProgress?: (done: number, total: number) => void,
) {
  try {
    // pdfjs transfers (detaches) the buffer it is given — always pass a copy.
    const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    for (let i = 1; i <= doc.numPages; i++) {
      try {
        const page = await doc.getPage(i);
        const base = page.getViewport({ scale: 1 });
        const scale = THUMB_W / base.width;
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;
        const url = canvas.toDataURL('image/jpeg', 0.75);
        const ratio = base.width / base.height;
        setSources((prev) => prev.map((s, si) => {
          if (si !== srcIdx) return s;
          const thumbs = [...s.thumbs];
          const ratios = [...s.ratios];
          thumbs[i - 1] = url;
          ratios[i - 1] = ratio;
          return { ...s, thumbs, ratios };
        }));
      } catch {
        // single-page render failure → keep placeholder
      }
      onProgress?.(i, doc.numPages);
    }
  } catch {
    // whole-document render failure → all placeholders, functions unaffected
  }
}

async function pickPdfBytes(multiple: boolean): Promise<{ name: string; bytes: Uint8Array }[]> {
  if (!isTauri()) return [];
  const { open } = await import('@tauri-apps/plugin-dialog');
  const { readFile } = await import('@tauri-apps/plugin-fs');
  const selected = await open({
    multiple,
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (!selected) return [];
  const paths = Array.isArray(selected) ? selected : [selected];
  const out: { name: string; bytes: Uint8Array }[] = [];
  for (const p of paths) {
    const bytes = await readFile(p);
    out.push({ name: p.replace(/\\/g, '/').split('/').pop() || 'document.pdf', bytes });
  }
  return out;
}

const POSITIONS: { id: StampPosition; en: string; zh: string }[] = [
  { id: 'center', en: 'Center', zh: '居中' },
  { id: 'watermark', en: 'Diagonal watermark', zh: '对角水印' },
  { id: 'top-left', en: 'Top left', zh: '左上' },
  { id: 'top-right', en: 'Top right', zh: '右上' },
  { id: 'bottom-left', en: 'Bottom left', zh: '左下' },
  { id: 'bottom-right', en: 'Bottom right', zh: '右下' },
];

const STAMP_COLORS = ['#dc2626', '#2563eb', '#059669', '#7c3aed', '#0f172a'];

export function PdfTools({ lang, active = true }: { lang: 'en' | 'zh'; active?: boolean }) {
  const [sources, setSources] = useState<SourceDoc[]>([]);
  const [pages, setPages] = useState<UiPage[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [rendering, setRendering] = useState<string | null>(null);
  const [history, setHistory] = useState<UiPage[][]>([]);
  const [error, setError] = useState<string | null>(null);

  const [textOn, setTextOn] = useState(false);
  const [text, setText] = useState('');
  const [textSize, setTextSize] = useState(48);
  const [textColor, setTextColor] = useState('#dc2626');
  const [textOpacity, setTextOpacity] = useState(0.25);
  const [textPos, setTextPos] = useState<StampPosition>('watermark');
  const [textScope, setTextScope] = useState<'all' | 'selected'>('all');

  const [imgOn, setImgOn] = useState(false);
  const [imgBytes, setImgBytes] = useState<Uint8Array | null>(null);
  const [imgKind, setImgKind] = useState<'png' | 'jpg'>('png');
  const [imgName, setImgName] = useState('');
  const [imgWidth, setImgWidth] = useState(120);
  const [imgOpacity, setImgOpacity] = useState(1);
  const [imgPos, setImgPos] = useState<StampPosition>('bottom-right');
  const [imgScope, setImgScope] = useState<'all' | 'selected'>('all');

  const [splitOpen, setSplitOpen] = useState(false);
  const [splitMode, setSplitMode] = useState<'two' | 'every'>('two');
  const [splitAt, setSplitAt] = useState(1);
  const [everyN, setEveryN] = useState(1);

  // Deskew (straighten crooked scans)
  const [deskewOpen, setDeskewOpen] = useState(false);
  const [skewDelta, setSkewDelta] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const [view, setView] = useState<'pages' | 'figures'>('pages');
  const [figMounted, setFigMounted] = useState(false);

  const openInputRef = useRef<HTMLInputElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  // Mirror of `sources` for use inside async callbacks (state closures go stale).
  const sourcesRef = useRef<SourceDoc[]>([]);
  sourcesRef.current = sources;

  const addFiles = useCallback(async (files: { name: string; bytes: Uint8Array }[]) => {
    if (files.length === 0) return;
    setError(null);
    setBusy(lang === 'zh' ? '正在读取 PDF…' : 'Reading PDF…');
    try {
      for (const f of files) {
        // Pages come from pdf-lib (fast, reliable) so every function is
        // available immediately; previews render in the background.
        const info = await pdfInfo(f.bytes);
        const srcIdx = sourcesRef.current.length;
        const newSource: SourceDoc = {
          name: f.name,
          bytes: f.bytes,
          pageCount: info.pageCount,
          thumbs: Array.from({ length: info.pageCount }, () => null),
          ratios: Array.from({ length: info.pageCount }, () => 0.77),
        };
        const newPages: UiPage[] = Array.from({ length: info.pageCount }, (_, i) => ({
          src: srcIdx,
          page: i,
          rotate: 0,
          key: `${srcIdx}:${i}`,
        }));
        setSources((prev) => [...prev, newSource]);
        setPages((prev) => [...prev, ...newPages]);
        sourcesRef.current = [...sourcesRef.current, newSource];
        // Background preview rendering — never blocks, never fatal.
        setRendering(lang === 'zh' ? `正在渲染预览（${f.name}）…` : `Rendering previews (${f.name})…`);
        renderThumbsProgressive(f.bytes, srcIdx, setSources, (d, t) =>
          setRendering(d < t
            ? (lang === 'zh' ? `正在渲染预览 ${f.name}（${d}/${t}）…` : `Rendering previews ${f.name} (${d}/${t})…`)
            : null));
      }
    } catch (err: any) {
      setError(err?.message || String(err));
    } finally {
      setBusy(null);
    }
  }, [lang]);

  /** Apply a pages mutation with undo support. */
  const mutatePages = useCallback((fn: (prev: UiPage[]) => UiPage[]) => {
    setHistory((h) => [...h.slice(-49), pages]);
    setPages((prev) => fn(prev));
  }, [pages]);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setPages(prev);
      setSelected((sel) => {
        const keys = new Set(prev.map((p) => p.key));
        return new Set([...sel].filter((k) => keys.has(k)));
      });
      return h.slice(0, -1);
    });
  }, []);

  // Cmd/Ctrl+Z undo — only while this tab is active and not typing in a field.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || e.shiftKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      e.preventDefault();
      undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, undo]);

  const handleOpen = useCallback(async () => {
    if (isTauri()) {
      const files = await pickPdfBytes(true);
      await addFiles(files);
    } else {
      openInputRef.current?.click();
    }
  }, [addFiles]);

  const handleOpenInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const out: { name: string; bytes: Uint8Array }[] = [];
    for (const f of files) {
      out.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
    }
    await addFiles(out);
  };

  const toggleSelect = (key: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectedPages = pages.filter((p) => selected.has(p.key));

  const rotateSelected = (delta: number) => {
    if (selected.size === 0) return;
    mutatePages((prev) => prev.map((p) => selected.has(p.key) ? { ...p, rotate: (p.rotate + delta + 360) % 360 } : p));
  };

  /** Pages the deskew actions target: the selection, or all pages when nothing is selected. */
  const deskewTargets = (): UiPage[] => (selected.size > 0 ? pages.filter((p) => selected.has(p.key)) : pages);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 8000);
  };

  /** Manual deskew: add the slider angle to every target page. */
  const applyManualSkew = () => {
    if (skewDelta === 0) return;
    const keys = new Set(deskewTargets().map((p) => p.key));
    mutatePages((prev) => prev.map((p) => (keys.has(p.key) ? { ...p, skew: (p.skew || 0) + skewDelta } : p)));
    showNotice(
      lang === 'zh'
        ? `已旋转 ${keys.size} 页（${skewDelta > 0 ? '+' : ''}${skewDelta.toFixed(1)}°）`
        : `Rotated ${keys.size} page${keys.size > 1 ? 's' : ''} by ${skewDelta > 0 ? '+' : ''}${skewDelta.toFixed(1)}°`,
    );
    setSkewDelta(0);
  };

  /**
   * Auto-deskew: render each target page as it currently stands (including
   * any rotation/skew already applied), detect the remaining tilt by
   * projection-profile analysis, and add the correction. Vector-preserving —
   * pages are never rasterized into the output.
   */
  const autoDeskew = async () => {
    const targets = deskewTargets();
    if (targets.length === 0) return;
    setError(null);
    const corrections = new Map<string, number>();
    const docs = new Map<number, any>();
    try {
      for (let n = 0; n < targets.length; n++) {
        const p = targets[n];
        setBusy(lang === 'zh' ? `正在分析第 ${n + 1}/${targets.length} 页…` : `Analyzing page ${n + 1}/${targets.length}…`);
        try {
          let doc = docs.get(p.src);
          if (!doc) {
            // pdfjs detaches the buffer — always hand it a copy.
            doc = await pdfjs.getDocument({ data: sourcesRef.current[p.src].bytes.slice() }).promise;
            docs.set(p.src, doc);
          }
          const page = await doc.getPage(p.page + 1);
          const rot = (((page.rotate + p.rotate) % 360) + 360) % 360;
          const base = page.getViewport({ scale: 1, rotation: rot });
          const scale = Math.min(2, 1000 / base.width);
          const viewport = page.getViewport({ scale, rotation: rot });
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvas, viewport }).promise;

          // Apply the page's existing skew so we detect only the RESIDUAL tilt.
          let analyzed = canvas;
          if (p.skew) {
            const c2 = document.createElement('canvas');
            c2.width = canvas.width;
            c2.height = canvas.height;
            const ctx = c2.getContext('2d')!;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, c2.width, c2.height);
            ctx.translate(c2.width / 2, c2.height / 2);
            ctx.rotate((-p.skew * Math.PI) / 180); // CSS/canvas: negative = CCW visually
            ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
            analyzed = c2;
          }
          const ctx = analyzed.getContext('2d')!;
          const img = ctx.getImageData(0, 0, analyzed.width, analyzed.height);
          const corr = detectSkewAngle(img);
          if (Math.abs(corr) >= 0.15) corrections.set(p.key, corr);
        } catch {
          // single-page failure → leave that page untouched
        }
      }
    } finally {
      for (const doc of docs.values()) {
        try { doc.destroy(); } catch { /* ignore */ }
      }
    }
    setBusy(null);
    if (corrections.size === 0) {
      showNotice(lang === 'zh' ? '所有页面已经很直，无需纠偏。' : 'Pages already look straight — nothing to correct.');
      return;
    }
    mutatePages((prev) => prev.map((p) => (corrections.has(p.key) ? { ...p, skew: (p.skew || 0) + corrections.get(p.key)! } : p)));
    const parts = targets
      .filter((p) => corrections.has(p.key))
      .slice(0, 4)
      .map((p) => {
        const idx = pages.findIndex((x) => x.key === p.key) + 1;
        const a = corrections.get(p.key)!;
        return `${lang === 'zh' ? '第' : 'p'}${idx}${lang === 'zh' ? '页' : ''} ${a > 0 ? '+' : ''}${a.toFixed(1)}°`;
      });
    const more = corrections.size > 4 ? (lang === 'zh' ? ` 等 ${corrections.size} 页` : ` +${corrections.size - 4} more`) : '';
    showNotice(
      (lang === 'zh' ? '已自动纠偏：' : 'Auto-deskewed: ') + parts.join(', ') + more,
    );
  };

  const deleteSelected = () => {
    if (selected.size === 0) return;
    mutatePages((prev) => prev.filter((p) => !selected.has(p.key)));
    setSelected(new Set());
  };

  const moveSelected = (dir: -1 | 1) => {
    if (selected.size === 0) return;
    mutatePages((prev) => {
      const arr = [...prev];
      if (dir === -1) {
        for (let i = 1; i < arr.length; i++) {
          if (selected.has(arr[i].key) && !selected.has(arr[i - 1].key)) {
            [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
          }
        }
      } else {
        for (let i = arr.length - 2; i >= 0; i--) {
          if (selected.has(arr[i].key) && !selected.has(arr[i + 1].key)) {
            [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
          }
        }
      }
      return arr;
    });
  };

  const buildStamps = (): { t: TextStamp | null; i: ImageStamp | null } => {
    const selIdx = pages.map((p, i) => (selected.has(p.key) ? i : -1)).filter((i) => i >= 0);
    const t: TextStamp | null = textOn && text.trim()
      ? {
          text: text.trim(),
          size: textSize,
          color: textColor,
          opacity: textOpacity,
          position: textPos,
          pages: textScope === 'all' ? 'all' : selIdx,
        }
      : null;
    const i: ImageStamp | null = imgOn && imgBytes
      ? {
          bytes: imgBytes,
          kind: imgKind,
          width: imgWidth,
          opacity: imgOpacity,
          position: imgPos,
          pages: imgScope === 'all' ? 'all' : selIdx,
        }
      : null;
    return { t, i };
  };

  const handleSave = async (onlySelected: boolean) => {
    const outPages = onlySelected ? selectedPages : pages;
    if (outPages.length === 0) return;
    setError(null);
    setBusy(lang === 'zh' ? '正在生成 PDF…' : 'Building PDF…');
    try {
      const { t, i } = buildStamps();
      const bytes = await buildPdf(sources.map((s) => s.bytes), outPages, t, i);
      const base = (sources[0]?.name || 'document').replace(/\.pdf$/i, '');
      const name = onlySelected ? `${base}-extract.pdf` : `${base}-edited.pdf`;
      const saved = await saveFile(name, bytes, [{ name: 'PDF', extensions: ['pdf'] }]);
      if (saved) setBusy(null);
    } catch (err: any) {
      setError(err?.message || String(err));
    } finally {
      setBusy(null);
    }
  };

  const clearAll = () => {
    setSources([]);
    setPages([]);
    setSelected(new Set());
    setHistory([]);
    setError(null);
  };

  /** Split the current page sequence into multiple PDFs. */
  const handleSplit = async () => {
    const total = pages.length;
    setError(null);
    const base = (sources[0]?.name || 'document').replace(/\.pdf$/i, '');
    const srcBytes = sources.map((s) => s.bytes);
    const { t, i } = buildStamps();
    try {
      if (splitMode === 'two') {
        const n = Math.min(Math.max(1, splitAt), total - 1);
        setBusy(lang === 'zh' ? '正在生成两部分…' : 'Building both parts…');
        const part1 = await buildPdf(srcBytes, pages.slice(0, n), t, i);
        const part2 = await buildPdf(srcBytes, pages.slice(n), t, i);
        if (isTauri()) {
          // One folder picker → both parts written automatically.
          const { open } = await import('@tauri-apps/plugin-dialog');
          const dir = await open({
            directory: true,
            multiple: false,
            title: lang === 'zh' ? '选择保存两个部分的文件夹' : 'Choose a folder for the two parts',
          });
          if (!dir || Array.isArray(dir)) { setBusy(null); setSplitOpen(false); return; }
          const { writeFile } = await import('@tauri-apps/plugin-fs');
          const root = dir.replace(/\/+$/, '');
          await writeFile(`${root}/${base}-part1.pdf`, part1);
          await writeFile(`${root}/${base}-part2.pdf`, part2);
        } else {
          // Browser: one ZIP containing both parts.
          const zip = new JSZip();
          zip.file(`${base}-part1.pdf`, part1);
          zip.file(`${base}-part2.pdf`, part2);
          const zipBytes = await zip.generateAsync({ type: 'uint8array' });
          await saveFile(`${base}-parts.zip`, zipBytes, [{ name: 'ZIP', extensions: ['zip'] }]);
        }
      } else {
        const n = Math.max(1, everyN);
        if (n >= total) {
          setError(lang === 'zh'
            ? `N 必须小于总页数（当前共 ${total} 页），否则无法拆分。`
            : `N must be smaller than the page count (${total}) — otherwise nothing is split.`);
          return;
        }
        const zip = new JSZip();
        let part = 0;
        for (let start = 0; start < total; start += n) {
          part += 1;
          setBusy(lang === 'zh' ? `正在拆分（${part}）…` : `Splitting (${part})…`);
          const chunk = pages.slice(start, start + n);
          const bytes = await buildPdf(srcBytes, chunk, t, i);
          const end = Math.min(start + n, total);
          zip.file(`${base}-p${start + 1}-${end}.pdf`, bytes);
        }
        setBusy(lang === 'zh' ? '正在打包 ZIP…' : 'Packing ZIP…');
        const zipBytes = await zip.generateAsync({ type: 'uint8array' });
        await saveFile(`${base}-split.zip`, zipBytes, [{ name: 'ZIP', extensions: ['zip'] }]);
      }
    } catch (err: any) {
      setError(err?.message || String(err));
    } finally {
      setBusy(null);
      setSplitOpen(false);
    }
  };

  const pickStampImage = () => {
    imgInputRef.current?.click();
  };

  const handleImgInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setImgBytes(new Uint8Array(await f.arrayBuffer()));
    setImgKind(f.type === 'image/jpeg' ? 'jpg' : 'png');
    setImgName(f.name);
  };

  const thumbFor = (p: UiPage) => sources[p.src]?.thumbs[p.page] || '';
  const ratioFor = (p: UiPage) => sources[p.src]?.ratios[p.page] || 0.77;

  // Stable source list for the Figures tab — recompute only when files are
  // added, NOT on every thumbnail update (sources identity changes then).
  const figSources = useMemo(
    () => sources.map((s) => ({ name: s.name, bytes: s.bytes, pageCount: s.pageCount })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sources.length],
  );

  return (
    <div className="h-full flex flex-col bg-[var(--bg-page)]">
      {/* Hidden file inputs (browser/dev path; Tauri uses native dialogs) */}
      <input
        ref={openInputRef}
        type="file"
        accept="application/pdf"
        multiple
        data-testid="pdf-open-input"
        className="hidden"
        onChange={handleOpenInputChange}
      />
      <input
        ref={imgInputRef}
        type="file"
        accept="image/png,image/jpeg"
        data-testid="pdf-stamp-input"
        className="hidden"
        onChange={handleImgInputChange}
      />
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--border-color)] bg-[var(--bg-card)] flex-wrap shrink-0">
        <span
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0"
          style={{ backgroundColor: 'var(--cat-red-soft)', color: 'var(--cat-red)' }}
        >
          <FileDigit className="w-4 h-4" />
        </span>
        <span className="text-sm font-semibold text-[var(--text-primary)] mr-2">
          {lang === 'zh' ? 'PDF 工具' : 'PDF Tools'}
        </span>
        {pages.length > 0 && (
          <span className="flex rounded-lg border border-[var(--border-color)] overflow-hidden mr-1">
            <button
              onClick={() => setView('pages')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${view === 'pages' ? 'text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'}`}
              style={view === 'pages' ? { backgroundColor: 'var(--cat-red)' } : undefined}
            >
              {lang === 'zh' ? '页面' : 'Pages'}
            </button>
            <button
              onClick={() => { setView('figures'); setFigMounted(true); }}
              className={`px-3 py-1.5 text-xs font-medium transition-colors flex items-center gap-1 ${view === 'figures' ? 'text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'}`}
              style={view === 'figures' ? { backgroundColor: 'var(--cat-red)' } : undefined}
            >
              <Images className="w-3.5 h-3.5" />
              {lang === 'zh' ? '图片' : 'Figures'}
            </button>
          </span>
        )}
        <button onClick={handleOpen} className="btn-secondary text-xs py-1.5 px-3" disabled={!!busy}>
          {sources.length === 0 ? <FolderOpen className="w-3.5 h-3.5" /> : <Merge className="w-3.5 h-3.5" />}
          {sources.length === 0
            ? (lang === 'zh' ? '打开 PDF' : 'Open PDF')
            : (lang === 'zh' ? '合并 PDF' : 'Merge PDF')}
        </button>
        {view === 'pages' && pages.length > 0 && (
          <>
            <span className="w-px h-5 bg-[var(--border-color)] mx-1" />
            <span className="flex items-center gap-0.5">
              <button onClick={() => rotateSelected(-90)} disabled={selected.size === 0} className="btn-ghost text-xs py-1.5 px-2 disabled:opacity-40" title={lang === 'zh' ? '逆时针旋转所选页' : 'Rotate selected left'}>
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => rotateSelected(90)} disabled={selected.size === 0} className="btn-ghost text-xs py-1.5 px-2 disabled:opacity-40" title={lang === 'zh' ? '顺时针旋转所选页' : 'Rotate selected right'}>
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => { setDeskewOpen(!deskewOpen); setSkewDelta(0); }}
                className={`btn-ghost text-xs py-1.5 px-2 ${deskewOpen ? 'bg-[var(--bg-elevated)]' : ''}`}
                title={lang === 'zh' ? '纠偏：把扫歪的页面转正' : 'Deskew: straighten crooked scans'}
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{lang === 'zh' ? '纠偏' : 'Deskew'}</span>
              </button>
              <span className="text-xs text-[var(--text-muted)] hidden md:inline">{lang === 'zh' ? '旋转' : 'Rotate'}</span>
            </span>
            <span className="flex items-center gap-0.5">
              <button onClick={() => moveSelected(-1)} disabled={selected.size === 0} className="btn-ghost text-xs py-1.5 px-2 disabled:opacity-40" title={lang === 'zh' ? '所选页前移' : 'Move selected earlier'}>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => moveSelected(1)} disabled={selected.size === 0} className="btn-ghost text-xs py-1.5 px-2 disabled:opacity-40" title={lang === 'zh' ? '所选页后移' : 'Move selected later'}>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs text-[var(--text-muted)] hidden md:inline">{lang === 'zh' ? '移动' : 'Move'}</span>
            </span>
            <button onClick={deleteSelected} disabled={selected.size === 0} className="btn-ghost text-xs py-1.5 px-2 disabled:opacity-40" title={lang === 'zh' ? '删除所选页' : 'Delete selected pages'}>
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{lang === 'zh' ? '删除' : 'Delete'}</span>
            </button>
            <button onClick={() => handleSave(true)} disabled={selected.size === 0 || !!busy} className="btn-ghost text-xs py-1.5 px-2 disabled:opacity-40" title={lang === 'zh' ? '将所选页导出为新 PDF' : 'Extract selected pages as a new PDF'}>
              <FileOutput className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{lang === 'zh' ? '提取所选' : 'Extract'}</span>
            </button>
            <button onClick={undo} disabled={history.length === 0} className="btn-ghost text-xs py-1.5 px-2 disabled:opacity-40" title={lang === 'zh' ? '撤销上一步 (⌘Z)' : 'Undo last action (⌘Z)'}>
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{lang === 'zh' ? '撤销' : 'Undo'}</span>
            </button>
            <button
              onClick={() => { setSplitAt(1); setEveryN(1); setSplitMode('two'); setSplitOpen(true); }}
              disabled={pages.length < 2 || !!busy}
              className="btn-ghost text-xs py-1.5 px-2 disabled:opacity-40"
              title={lang === 'zh' ? '拆分为多个 PDF' : 'Split into multiple PDFs'}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{lang === 'zh' ? '拆分' : 'Split'}</span>
            </button>
            <span className="w-px h-5 bg-[var(--border-color)] mx-1" />
            <button onClick={() => setSelected(new Set(pages.map((p) => p.key)))} className="btn-ghost text-xs py-1.5 px-2">
              {lang === 'zh' ? '全选' : 'All'}
            </button>
            <button onClick={() => setSelected(new Set())} className="btn-ghost text-xs py-1.5 px-2">
              {lang === 'zh' ? '取消选择' : 'None'}
            </button>
            <span className="w-px h-5 bg-[var(--border-color)] mx-1" />
            <button onClick={() => handleSave(false)} disabled={!!busy} className="btn-primary text-xs py-1.5 px-3">
              <Save className="w-3.5 h-3.5" />
              {lang === 'zh' ? '保存 PDF' : 'Save PDF'}
            </button>
            <button onClick={clearAll} className="btn-ghost text-xs py-1.5 px-2" title={lang === 'zh' ? '清空全部' : 'Clear all'}>
              <X className="w-3.5 h-3.5" />
            </button>
          </>
        )}
        <span className="ml-auto text-xs text-[var(--text-muted)]">
          {pages.length > 0 && (
            <span>
              {pages.length} {lang === 'zh' ? '页' : 'pages'}
              {selected.size > 0 && (lang === 'zh' ? ` · 已选 ${selected.size}` : ` · ${selected.size} selected`)}
              {sources.length > 1 && (lang === 'zh' ? ` · ${sources.length} 个文件` : ` · ${sources.length} files`)}
            </span>
          )}
        </span>
      </div>

      {error && (
        <div className="mx-4 mt-3 p-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger)] text-sm text-[var(--danger)] shrink-0">
          {error}
        </div>
      )}
      {notice && (
        <div className="mx-4 mt-3 p-3 rounded-lg bg-[var(--success-soft)] border border-[var(--success)] text-sm text-[var(--success)] shrink-0">
          {notice}
        </div>
      )}
      {/* Deskew panel */}
      {deskewOpen && view === 'pages' && pages.length > 0 && (
        <div className="px-4 py-2.5 border-b border-[var(--border-color)] bg-[var(--bg-card)] flex items-center gap-3 flex-wrap shrink-0">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <ScanLine className="w-3.5 h-3.5" style={{ color: 'var(--cat-red)' }} />
            {lang === 'zh' ? '纠偏' : 'Deskew'}
          </span>
          <button
            onClick={autoDeskew}
            disabled={!!busy}
            className="btn-primary text-xs py-1.5 px-3 disabled:opacity-40"
            title={lang === 'zh' ? '自动检测并转正每一页' : 'Detect and straighten each page automatically'}
          >
            <Wand2 className="w-3.5 h-3.5" />
            {lang === 'zh'
              ? (selected.size > 0 ? `自动纠偏（${selected.size} 页）` : `自动纠偏（全部 ${pages.length} 页）`)
              : (selected.size > 0 ? `Auto-deskew ${selected.size} selected` : `Auto-deskew all ${pages.length}`)}
          </button>
          <span className="w-px h-5 bg-[var(--border-color)]" />
          <span className="text-xs text-[var(--text-secondary)]">{lang === 'zh' ? '手动：' : 'Manual:'}</span>
          <input
            type="range"
            min={-15}
            max={15}
            step={0.1}
            value={skewDelta}
            onChange={(e) => setSkewDelta(Number(e.target.value))}
            className="w-40 accent-[var(--cat-red)]"
          />
          <input
            type="number"
            min={-15}
            max={15}
            step={0.1}
            value={skewDelta}
            onChange={(e) => setSkewDelta(Math.max(-15, Math.min(15, Number(e.target.value) || 0)))}
            className="input w-20 text-xs py-1"
          />
          <span className="text-xs text-[var(--text-muted)]">°</span>
          <button onClick={applyManualSkew} disabled={skewDelta === 0 || !!busy} className="btn-secondary text-xs py-1.5 px-3 disabled:opacity-40">
            {lang === 'zh'
              ? (selected.size > 0 ? `旋转所选 ${selected.size} 页` : `旋转全部 ${pages.length} 页`)
              : (selected.size > 0 ? `Rotate ${selected.size} selected` : `Rotate all ${pages.length}`)}
          </button>
          <span className="text-[11px] text-[var(--text-muted)]">
            {lang === 'zh' ? '缩略图实时预览，应用后可 ⌘Z 撤销' : 'Thumbnails preview live; ⌘Z undoes an apply'}
          </span>
        </div>
      )}
      {view === 'pages' && pages.length > 0 && selected.size === 0 && !busy && (
        <div
          className="px-4 py-1.5 text-xs shrink-0"
          style={{ backgroundColor: 'var(--cat-red-soft)', color: 'var(--cat-red)' }}
        >
          {lang === 'zh'
            ? '点击页面缩略图进行选择，然后使用 旋转 / 移动 / 删除 / 提取；也可以悬停单页直接使用快捷按钮。'
            : 'Click page thumbnails to select them, then use Rotate / Move / Delete / Extract — or hover a single page for quick actions.'}
        </div>
      )}
      {busy && (
        <div className="mx-4 mt-3 p-3 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-sm text-[var(--text-secondary)] flex items-center gap-2 shrink-0">
          <Loader2 className="w-4 h-4 animate-spin" /> {busy}
        </div>
      )}
      {!busy && rendering && (
        <div className="px-4 py-1.5 text-xs text-[var(--text-muted)] flex items-center gap-2 shrink-0">
          <Loader2 className="w-3 h-3 animate-spin" /> {rendering}
        </div>
      )}

      {/* Body */}
      {pages.length === 0 ? (        <div className="flex-1 flex items-center justify-center p-8">
          <div
            className="w-full max-w-lg rounded-2xl border-2 border-dashed border-[var(--border-strong)] p-10 text-center"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const files = Array.from(e.dataTransfer.files)
                .filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
              Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })))
                .then(addFiles);
            }}
          >
            <span
              className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4"
              style={{ backgroundColor: 'var(--cat-red-soft)', color: 'var(--cat-red)' }}
            >
              <FileDigit className="w-7 h-7" />
            </span>
            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-1">
              {lang === 'zh' ? '打开或拖入 PDF 文件' : 'Open or drop a PDF'}
            </h3>
            <p className="text-sm text-[var(--text-secondary)] mb-5">
              {lang === 'zh'
                ? '合并 · 拆分 · 旋转 · 排序 · 文字/图片水印 — 全部在本机完成'
                : 'Merge · split · rotate · reorder · text/image stamps — all on this device'}
            </p>
            <button onClick={handleOpen} className="btn-primary">
              <FolderOpen className="w-4 h-4" />
              {lang === 'zh' ? '打开 PDF' : 'Open PDF'}
            </button>
          </div>
        </div>
      ) : (
        <>
        {figMounted && (
          <div className={view === 'figures' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
            <FiguresPanel sources={figSources} lang={lang} />
          </div>
        )}
        <div className={view === 'pages' ? 'flex-1 min-h-0 flex flex-col lg:flex-row' : 'hidden'}>
          {/* Page grid */}
          <div className="flex-1 min-h-0 overflow-auto p-4">
            <div className="flex flex-wrap gap-3">
              {pages.map((p, idx) => {
                const isSel = selected.has(p.key);
                const rotated = p.rotate % 180 !== 0;
                const ratio = ratioFor(p);
                // Live deskew preview: applied skew + (while the panel is open)
                // the slider delta for target pages.
                const isDeskewTarget = deskewOpen && (selected.size === 0 || selected.has(p.key));
                const previewSkew = (p.skew || 0) + (isDeskewTarget ? skewDelta : 0);
                return (
                  <div
                    key={p.key}
                    onClick={() => toggleSelect(p.key)}
                    className={`group relative cursor-pointer rounded-lg border-2 p-1.5 transition-all select-none ${
                      isSel
                        ? 'border-[var(--cat-red)] bg-[var(--cat-red-soft)]'
                        : 'border-[var(--border-color)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]'
                    }`}
                    style={{ width: THUMB_W + 16 }}
                  >
                    {isSel && (
                      <span
                        className="absolute top-1 left-1 z-10 w-4 h-4 rounded-full flex items-center justify-center text-white text-[10px] font-bold"
                        style={{ backgroundColor: 'var(--cat-red)' }}
                      >
                        ✓
                      </span>
                    )}
                    <span className="absolute top-1 right-1 z-10 hidden group-hover:flex gap-0.5">
                      <button
                        data-testid="tile-rotate"
                        onClick={(e) => {
                          e.stopPropagation();
                          mutatePages((prev) => prev.map((x) => x.key === p.key ? { ...x, rotate: (x.rotate + 90) % 360 } : x));
                        }}
                        className="w-5 h-5 rounded bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        title={lang === 'zh' ? '旋转此页' : 'Rotate this page'}
                      >
                        <RotateCw className="w-3 h-3" />
                      </button>
                      <button
                        data-testid="tile-delete"
                        onClick={(e) => {
                          e.stopPropagation();
                          mutatePages((prev) => prev.filter((x) => x.key !== p.key));
                          setSelected((prev) => { const n = new Set(prev); n.delete(p.key); return n; });
                        }}
                        className="w-5 h-5 rounded bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--danger)]"
                        title={lang === 'zh' ? '删除此页' : 'Delete this page'}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                    <div
                      className="flex items-center justify-center overflow-hidden rounded bg-white"
                      style={{ height: THUMB_W / Math.max(ratio, 0.4), maxHeight: 220 }}
                    >
                      {thumbFor(p) ? (
                        <img
                          src={thumbFor(p)!}
                          alt={`p${p.page + 1}`}
                          draggable={false}
                          style={{
                            transform: `rotate(${p.rotate - previewSkew}deg)`,
                            width: rotated ? undefined : '100%',
                            height: rotated ? '100%' : undefined,
                            maxWidth: rotated ? '100%' : undefined,
                            maxHeight: '100%',
                            objectFit: 'contain',
                          }}
                        />
                      ) : (
                        <span className="flex flex-col items-center gap-1 text-[var(--text-muted)]">
                          <FileDigit className="w-6 h-6" />
                          <span className="text-[10px]">{lang === 'zh' ? `第 ${p.page + 1} 页` : `Page ${p.page + 1}`}</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1 px-0.5">
                      <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
                        #{idx + 1}
                      </span>
                      {p.skew ? (
                        <span className="text-[10px] font-medium" style={{ color: 'var(--cat-red)' }}>
                          {p.skew > 0 ? '+' : ''}{p.skew.toFixed(1)}°
                        </span>
                      ) : null}
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {sources.length > 1 ? `${sources[p.src].name.slice(0, 10)} · ` : ''}p{p.page + 1}
                        {p.rotate ? ` · ${p.rotate}°` : ''}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Stamp sidebar — always visible; stacks below the grid on narrow windows */}
          <div className="w-full lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-color)] bg-[var(--bg-card)] overflow-auto p-4 space-y-4 max-h-[45%] lg:max-h-none">
            {/* Text stamp */}
            <div className="rounded-xl border border-[var(--border-color)] p-3">
              <label className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)] cursor-pointer">
                <input type="checkbox" checked={textOn} onChange={(e) => setTextOn(e.target.checked)} className="accent-[var(--cat-red)]" />
                <Type className="w-4 h-4" style={{ color: 'var(--cat-red)' }} />
                {lang === 'zh' ? '文字水印' : 'Text stamp'}
              </label>
              {textOn && (
                <div className="mt-3 space-y-2.5">
                  <input className="input text-xs py-1.5" placeholder={lang === 'zh' ? '例如：机密 / Draft' : 'e.g. CONFIDENTIAL'} value={text} onChange={(e) => setText(e.target.value)} />
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[var(--text-muted)] w-12">{lang === 'zh' ? '字号' : 'Size'}</label>
                    <input type="number" min={8} max={144} className="input text-xs py-1 w-20" value={textSize} onChange={(e) => setTextSize(Number(e.target.value) || 48)} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {STAMP_COLORS.map((c) => (
                      <button
                        key={c}
                        onClick={() => setTextColor(c)}
                        className="w-6 h-6 rounded-full border-2"
                        style={{ backgroundColor: c, borderColor: textColor === c ? 'var(--text-primary)' : 'transparent' }}
                        title={c}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[var(--text-muted)] w-12">{lang === 'zh' ? '透明' : 'Opacity'}</label>
                    <input type="range" min={0.05} max={1} step={0.05} value={textOpacity} onChange={(e) => setTextOpacity(Number(e.target.value))} className="flex-1 accent-[var(--cat-red)]" />
                    <span className="text-xs text-[var(--text-muted)] w-8">{Math.round(textOpacity * 100)}%</span>
                  </div>
                  <select className="select text-xs py-1.5" value={textPos} onChange={(e) => setTextPos(e.target.value as StampPosition)}>
                    {POSITIONS.map((p) => <option key={p.id} value={p.id}>{lang === 'zh' ? p.zh : p.en}</option>)}
                  </select>
                  <select className="select text-xs py-1.5" value={textScope} onChange={(e) => setTextScope(e.target.value as 'all' | 'selected')}>
                    <option value="all">{lang === 'zh' ? '所有页面' : 'All pages'}</option>
                    <option value="selected">{lang === 'zh' ? '仅所选页' : 'Selected pages only'}</option>
                  </select>
                </div>
              )}
            </div>

            {/* Image stamp */}
            <div className="rounded-xl border border-[var(--border-color)] p-3">
              <label className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)] cursor-pointer">
                <input type="checkbox" checked={imgOn} onChange={(e) => setImgOn(e.target.checked)} className="accent-[var(--cat-red)]" />
                <ImageIcon className="w-4 h-4" style={{ color: 'var(--cat-red)' }} />
                {lang === 'zh' ? '图片/签名' : 'Image / signature'}
              </label>
              {imgOn && (
                <div className="mt-3 space-y-2.5">
                  <button onClick={pickStampImage} className="btn-secondary text-xs py-1.5 px-3 w-full">
                    {imgName || (lang === 'zh' ? '选择 PNG / JPG…' : 'Choose PNG / JPG…')}
                  </button>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[var(--text-muted)] w-12">{lang === 'zh' ? '宽度' : 'Width'}</label>
                    <input type="number" min={20} max={500} className="input text-xs py-1 w-20" value={imgWidth} onChange={(e) => setImgWidth(Number(e.target.value) || 120)} />
                    <span className="text-xs text-[var(--text-muted)]">pt</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[var(--text-muted)] w-12">{lang === 'zh' ? '透明' : 'Opacity'}</label>
                    <input type="range" min={0.05} max={1} step={0.05} value={imgOpacity} onChange={(e) => setImgOpacity(Number(e.target.value))} className="flex-1 accent-[var(--cat-red)]" />
                    <span className="text-xs text-[var(--text-muted)] w-8">{Math.round(imgOpacity * 100)}%</span>
                  </div>
                  <select className="select text-xs py-1.5" value={imgPos} onChange={(e) => setImgPos(e.target.value as StampPosition)}>
                    {POSITIONS.filter((p) => p.id !== 'watermark').map((p) => <option key={p.id} value={p.id}>{lang === 'zh' ? p.zh : p.en}</option>)}
                  </select>
                  <select className="select text-xs py-1.5" value={imgScope} onChange={(e) => setImgScope(e.target.value as 'all' | 'selected')}>
                    <option value="all">{lang === 'zh' ? '所有页面' : 'All pages'}</option>
                    <option value="selected">{lang === 'zh' ? '仅所选页' : 'Selected pages only'}</option>
                  </select>
                </div>
              )}
            </div>

            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              {lang === 'zh'
                ? '水印在“保存 PDF”时应用；左侧页面的旋转/排序/删除会实时反映在输出中。'
                : 'Stamps are applied when you press “Save PDF”. Rotate / reorder / delete on the left are reflected in the output.'}
            </p>
          </div>
        </div>
        </>
      )}

      {/* Split dialog */}
      {splitOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setSplitOpen(false)} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-md p-6 border border-[var(--border-color)]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Scissors className="w-5 h-5" style={{ color: 'var(--cat-red)' }} />
                {lang === 'zh' ? '拆分 PDF' : 'Split PDF'}
              </h3>
              <button onClick={() => setSplitOpen(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 mb-5">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  checked={splitMode === 'two'}
                  onChange={() => setSplitMode('two')}
                  className="mt-1 accent-[var(--cat-red)]"
                />
                <span className="text-sm text-[var(--text-primary)] flex-1">
                  {lang === 'zh' ? '在第 N 页后拆成两个文件' : 'Two files, split after page'}
                  {' '}
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, pages.length - 1)}
                    disabled={splitMode !== 'two'}
                    value={splitAt}
                    onChange={(e) => setSplitAt(Number(e.target.value) || 1)}
                    className="input inline-block w-16 text-xs py-1 mx-1 disabled:opacity-40"
                  />
                  <span className="block text-xs text-[var(--text-muted)] mt-0.5">
                    {lang === 'zh'
                      ? `第 1–${Math.min(Math.max(1, splitAt), pages.length - 1)} 页 → part1；第 ${Math.min(Math.max(1, splitAt), pages.length - 1) + 1}–${pages.length} 页 → part2。选择一个文件夹，两个文件自动保存。`
                      : `Pages 1–${Math.min(Math.max(1, splitAt), pages.length - 1)} → part1; pages ${Math.min(Math.max(1, splitAt), pages.length - 1) + 1}–${pages.length} → part2. Pick one folder — both files are saved there automatically.`}
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  checked={splitMode === 'every'}
                  onChange={() => setSplitMode('every')}
                  className="mt-1 accent-[var(--cat-red)]"
                />
                <span className="text-sm text-[var(--text-primary)] flex-1">
                  {lang === 'zh' ? '每 N 页一个文件，打包为 ZIP' : 'Every N pages as one file, packed in a ZIP'}
                  {' '}
                  <input
                    type="number"
                    min={1}
                    max={pages.length}
                    disabled={splitMode !== 'every'}
                    value={everyN}
                    onChange={(e) => setEveryN(Number(e.target.value) || 1)}
                    className="input inline-block w-16 text-xs py-1 mx-1 disabled:opacity-40"
                  />
                  <span className="block text-xs text-[var(--text-muted)] mt-0.5">
                    {everyN >= pages.length
                      ? (lang === 'zh'
                          ? `N 必须小于总页数（${pages.length} 页）才能拆分`
                          : `N must be smaller than the page count (${pages.length}) to split`)
                      : (lang === 'zh'
                          ? `共 ${pages.length} 页 → ${Math.ceil(pages.length / Math.max(1, everyN))} 个 PDF，一次保存为 .zip（N=1 为逐页拆分）`
                          : `${pages.length} pages → ${Math.ceil(pages.length / Math.max(1, everyN))} PDFs, saved once as .zip (N=1 = single pages)`)}
                  </span>
                </span>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setSplitOpen(false)} className="btn-ghost text-xs py-2">
                {lang === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button onClick={handleSplit} className="btn-primary text-xs py-2">
                <Scissors className="w-3.5 h-3.5" />
                {lang === 'zh' ? '拆分' : 'Split'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
