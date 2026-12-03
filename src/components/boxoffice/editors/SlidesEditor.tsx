// =====================================================================
// BoxOffice — Slides editor (PowerPoint-like)
// =====================================================================

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useStore } from '@/stores';
import type { Protocol } from '@/types';
import { saveFile } from '@/lib/tauri';
import { useLabDocEditor } from '@/lib/useLabDocEditor';
import { defaultFileName } from '@/lib/fileFormats';
import { DirtyConfirmDialog } from '@/components/DirtyConfirmDialog';
import {
  X, Trash2, FileDown, CheckCircle2, Presentation, Play, Plus, Copy,
  Maximize2, Package, Save, FilePlus,
} from 'lucide-react';
import { readLabSpindleClipboardItems } from '../lib/clipboard';
import { exportReproducibilityBundle } from '../lib/bundleExport';
import { slidesToPlainText } from '../lib/aiContext';
export { slidesToPlainText };

import type {
  Slide, SlideElement, SlideElementStyle, SlideLayout,
  Transition, Animation, SlidesData, MasterSlide,
} from './slides/types';
import {
  CANVAS_W, CANVAS_H, THUMB_W,
} from './slides/types';
import {
  genId, clone, defaultSlidesData, migrateOldSlidesData,
  layoutPlaceholders, safeFileName, formatCitation,
} from './slides/utils';
import { slidesToPptxBlob } from './slides/export/pptxExport';
import { slidesToPdfBlob } from './slides/export/pdfExport';
import { SlidesRibbon, type RibbonTab } from './slides/ribbon/SlidesRibbon';
import { HomeTab } from './slides/tabs/HomeTab';
import { InsertTab } from './slides/tabs/InsertTab';
import { DesignTab } from './slides/tabs/DesignTab';
import { TransitionsTab } from './slides/tabs/TransitionsTab';
import { AnimationsTab } from './slides/tabs/AnimationsTab';
import { ViewTab, type SlideViewMode } from './slides/tabs/ViewTab';
import { ReferencesTab } from './slides/tabs/ReferencesTab';
import { LabSpindleTab } from './slides/tabs/LabSpindleTab';
import { MasterSlideDialog } from './slides/dialogs/MasterSlideDialog';
import { EquationDialog } from './slides/dialogs/EquationDialog';
import { ChartPickerDialog } from './slides/dialogs/ChartPickerDialog';
import { ConferenceTemplateDialog } from './slides/dialogs/ConferenceTemplateDialog';
import { PresenterView } from './slides/presenter/PresenterView';
import { SlideShow } from './slides/presenter/SlideShow';
import { DetachedWindowButton } from '@/components/DetachedWindowButton';
import { returnAndReembed } from '@/lib/detachedWindow';

/** AI context helper for slide decks. */
export function getSlidesContext(title: string, data: unknown): string {
  const body = slidesToPlainText(data);
  return `Title: ${title}\nType: slides\n---\n${body}`;
}

// -------------------------------------------------------------------------
// Component
// -------------------------------------------------------------------------
export function SlidesEditor({ initial, fileContent, onSave, onDelete, onClose, isActive = true, onDirtyChange, tabId, inline = false }: {
  initial: Protocol | null;
  fileContent?: string;
  onSave: (p: Partial<Protocol>) => void;
  onDelete?: (id: number) => void;
  onClose: () => void;
  isActive?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  tabId?: string;
  inline?: boolean;
}) {
  const settings = useStore((s) => s.settings);
  const literature = useStore((s) => s.literature);
  const protocols = useStore((s) => s.protocols);
  const lang = settings.language;

  const title = initial?.title || '';
  const untitled = lang === 'zh' ? '未命名幻灯片' : 'Untitled Slides';
  const [notice, setNotice] = useState<string | null>(null);
  const [data, setData] = useState<SlidesData>(() => {
    if (fileContent) {
      try {
        const parsed = JSON.parse(fileContent);
        return migrateOldSlidesData(parsed);
      } catch {
        return defaultSlidesData();
      }
    }
    if (initial?.description) {
      try {
        const parsed = JSON.parse(initial.description);
        return migrateOldSlidesData(parsed);
      } catch {
        return defaultSlidesData();
      }
    }
    return defaultSlidesData();
  });

  const [selectedSlideId, setSelectedSlideId] = useState<string>(data.slides[0]?.id || '');
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [editingElId, setEditingElId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<RibbonTab>('home');
  const [viewMode, setViewMode] = useState<SlideViewMode>('normal');

  const [presenterMode, setPresenterMode] = useState<'none' | 'presenter' | 'slideshow'>('none');

  const [history, setHistory] = useState<SlidesData[]>([clone(data)]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [showMasterDialog, setShowMasterDialog] = useState(false);
  const [showEquationDialog, setShowEquationDialog] = useState(false);
  const [showChartDialog, setShowChartDialog] = useState(false);
  const [showConferenceDialog, setShowConferenceDialog] = useState(false);
  const [showImageDialog, setShowImageDialog] = useState(false);
  const [imgUrl, setImgUrl] = useState('https://');

  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pdfContainerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    elId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    mode: 'move' | 'resize-se';
  } | null>(null);

  const {
    dirty, markDirty, saving, saveNotice,
    handleSave, handleSaveAs, showConfirm,
    confirmClose, onConfirmSave, onConfirmDiscard, onConfirmCancel,
  } = useLabDocEditor({
    initial,
    fileContent,
    docType: 'slides',
    produceFile: async () => {
      const blob = await slidesToPptxBlob(data, title);
      return {
        blob,
        defaultName: defaultFileName(title, 'slides'),
        filters: [{ name: 'PowerPoint', extensions: ['pptx'] }],
      };
    },
    onSave,
    isActive,
    tabId,
  });

  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);

  const canvasW = data.slideSize?.w || CANVAS_W;
  const canvasH = data.slideSize?.h || CANVAS_H;

  const currentSlide = useMemo(() =>
    data.slides.find((s) => s.id === selectedSlideId) || data.slides[0],
    [data.slides, selectedSlideId]
  );
  const selectedEl = currentSlide?.elements.find((e) => e.id === selectedElId);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 5000);
  };

  const notifySaved = (saved: string | null, filename: string) => {
    if (!saved) return;
    if (saved === filename) {
      showNotice(lang === 'zh' ? `已下载: ${filename}（保存在下载文件夹中）` : `Downloaded: ${filename} (saved to your Downloads folder)`);
    } else {
      showNotice(lang === 'zh' ? `已保存: ${saved}` : `Saved: ${saved}`);
    }
  };

  const pushHistory = useCallback((next: SlidesData) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      return [...sliced, clone(next)];
    });
    setHistoryIndex((i) => i + 1);
    setData(next);
    markDirty();
  }, [historyIndex, markDirty]);

  const undo = () => {
    if (historyIndex > 0) {
      const next = historyIndex - 1;
      setHistoryIndex(next);
      setData(clone(history[next]));
      setSelectedElId(null);
      setEditingElId(null);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const next = historyIndex + 1;
      setHistoryIndex(next);
      setData(clone(history[next]));
      setSelectedElId(null);
      setEditingElId(null);
    }
  };

  // -----------------------------------------------------------------------
  // Slide actions
  // -----------------------------------------------------------------------
  const addSlide = () => {
    const next = clone(data);
    const idx = next.slides.findIndex((s) => s.id === selectedSlideId);
    const newSlide: Slide = {
      id: genId(),
      bg: next.masterSlide?.bg || '#ffffff',
      layout: 'title-and-content',
      elements: [],
      notes: '',
      transition: { type: 'none', duration: 0.5 },
      hidden: false,
    };
    next.slides.splice(idx + 1, 0, newSlide);
    pushHistory(next);
    setSelectedSlideId(newSlide.id);
    setSelectedElId(null);
    setEditingElId(null);
  };

  const duplicateSlide = () => {
    const next = clone(data);
    const idx = next.slides.findIndex((s) => s.id === selectedSlideId);
    const orig = next.slides[idx];
    if (!orig) return;
    const dup: Slide = { ...clone(orig), id: genId() };
    dup.elements = dup.elements.map((e) => ({ ...clone(e), id: genId() }));
    next.slides.splice(idx + 1, 0, dup);
    pushHistory(next);
    setSelectedSlideId(dup.id);
  };

  const deleteSlide = () => {
    if (data.slides.length <= 1) return;
    const next = clone(data);
    const idx = next.slides.findIndex((s) => s.id === selectedSlideId);
    next.slides.splice(idx, 1);
    const newIdx = Math.max(0, idx - 1);
    pushHistory(next);
    setSelectedSlideId(next.slides[newIdx].id);
    setSelectedElId(null);
    setEditingElId(null);
  };

  const hideSlide = () => {
    if (!currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    if (slide) {
      slide.hidden = !slide.hidden;
      pushHistory(next);
    }
  };

  const moveSlide = (from: number, to: number) => {
    const next = clone(data);
    const [moved] = next.slides.splice(from, 1);
    next.slides.splice(to, 0, moved);
    pushHistory(next);
  };

  const applyLayout = (layout: SlideLayout) => {
    if (!currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    if (!slide) return;
    slide.layout = layout;
    slide.elements = layoutPlaceholders(layout);
    pushHistory(next);
    setSelectedElId(null);
    setEditingElId(null);
  };

  const updateSlideNotes = (notes: string) => {
    if (!currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    if (slide) {
      slide.notes = notes;
      setData(next);
      markDirty();
    }
  };

  // -----------------------------------------------------------------------
  // Element actions
  // -----------------------------------------------------------------------
  const addElement = (type: SlideElement['type']) => {
    if (!currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    if (!slide) return;

    const el: SlideElement = {
      id: genId(),
      type,
      x: canvasW / 2 - 80,
      y: canvasH / 2 - 40,
      w: type === 'line' || type === 'arrow' ? 160 : 160,
      h: type === 'line' || type === 'arrow' ? 4 : 80,
      content: type === 'text' ? (lang === 'zh' ? '文本' : 'Text') : undefined,
      style: {
        fontSize: 18,
        color: next.masterSlide?.bodyColor || '#0f172a',
        backgroundColor: type === 'rect' ? '#e2e8f0' : type === 'circle' ? '#bfdbfe' : undefined,
        borderColor: '#475569',
        borderWidth: type === 'line' || type === 'arrow' ? 2 : 1,
        align: 'left',
      },
    };
    slide.elements.push(el);
    pushHistory(next);
    setSelectedElId(el.id);
  };

  const insertElement = (el: SlideElement) => {
    if (!currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    if (!slide) return;
    slide.elements.push(el);
    pushHistory(next);
    setSelectedElId(el.id);
  };

  const addImageUrl = (url: string) => {
    if (!currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    if (!slide) return;
    const el: SlideElement = {
      id: genId(),
      type: 'image',
      x: canvasW / 2 - 120,
      y: canvasH / 2 - 90,
      w: 240,
      h: 180,
      src: url,
    };
    slide.elements.push(el);
    pushHistory(next);
    setSelectedElId(el.id);
  };

  const addImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      if (src.startsWith('data:image/')) addImageUrl(src);
    };
    reader.readAsDataURL(file);
  };

  const insertTable = (rows: number, cols: number) => {
    const cells: string[][] = [];
    for (let r = 0; r < rows; r++) {
      const row: string[] = [];
      for (let c = 0; c < cols; c++) row.push(lang === 'zh' ? `单元格 ${r + 1},${c + 1}` : `Cell ${r + 1},${c + 1}`);
      cells.push(row);
    }
    const el: SlideElement = {
      id: genId(),
      type: 'table',
      x: canvasW / 2 - 150,
      y: canvasH / 2 - 100,
      w: 300,
      h: rows * 40,
      data: cells,
      style: { fontSize: 14, color: '#0f172a', borderColor: '#475569', borderWidth: 1, align: 'left' },
    };
    insertElement(el);
  };

  const insertSmartArt = (type: 'hierarchy' | 'cycle' | 'process') => {
    if (!currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    if (!slide) return;
    const groupId = genId();
    const baseX = canvasW / 2 - 200;
    const baseY = canvasH / 2 - 60;
    const shapes: SlideElement[] = [];

    if (type === 'hierarchy') {
      shapes.push({ id: genId(), type: 'rect', x: baseX + 140, y: baseY, w: 120, h: 50, groupId, style: { backgroundColor: '#e2e8f0', borderColor: '#475569' } });
      [0, 1, 2].forEach((i) => {
        shapes.push({ id: genId(), type: 'rect', x: baseX + i * 110, y: baseY + 90, w: 90, h: 40, groupId, style: { backgroundColor: '#bfdbfe', borderColor: '#475569' } });
      });
    } else if (type === 'cycle') {
      [0, 1, 2, 3].forEach((i) => {
        const angle = (i / 4) * Math.PI * 2;
        const cx = baseX + 200 + Math.cos(angle) * 100;
        const cy = baseY + 60 + Math.sin(angle) * 60;
        shapes.push({ id: genId(), type: 'circle', x: cx - 35, y: cy - 25, w: 70, h: 50, groupId, style: { backgroundColor: '#bbf7d0', borderColor: '#475569' } });
      });
    } else {
      [0, 1, 2].forEach((i) => {
        shapes.push({ id: genId(), type: 'rect', x: baseX + i * 130, y: baseY + 30, w: 110, h: 50, groupId, style: { backgroundColor: '#fde68a', borderColor: '#475569' } });
      });
    }
    slide.elements.push(...shapes);
    pushHistory(next);
  };

  const updateSelectedStyle = (patch: Partial<SlideElementStyle>) => {
    if (!selectedElId || !currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    const el = slide?.elements.find((e) => e.id === selectedElId);
    if (!el) return;
    el.style = { ...el.style, ...patch };
    pushHistory(next);
  };

  const updateSelectedContent = (content: string) => {
    if (!selectedElId || !currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    const el = slide?.elements.find((e) => e.id === selectedElId);
    if (!el || el.type !== 'text') return;
    el.content = content;
    setData(next);
  };

  const pushContentChange = () => {
    if (!selectedElId || !currentSlide) return;
    const next = clone(data);
    pushHistory(next);
  };

  const deleteSelected = () => {
    if (!selectedElId || !currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    if (!slide) return;
    slide.elements = slide.elements.filter((e) => e.id !== selectedElId);
    pushHistory(next);
    setSelectedElId(null);
    setEditingElId(null);
  };

  const bringForward = () => {
    if (!selectedElId || !currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    const idx = slide?.elements.findIndex((e) => e.id === selectedElId);
    if (slide && idx !== undefined && idx < slide.elements.length - 1) {
      [slide.elements[idx], slide.elements[idx + 1]] = [slide.elements[idx + 1], slide.elements[idx]];
      pushHistory(next);
    }
  };

  const sendBackward = () => {
    if (!selectedElId || !currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    const idx = slide?.elements.findIndex((e) => e.id === selectedElId);
    if (slide && idx !== undefined && idx > 0) {
      [slide.elements[idx], slide.elements[idx - 1]] = [slide.elements[idx - 1], slide.elements[idx]];
      pushHistory(next);
    }
  };

  const groupSelected = () => {
    if (!selectedEl) return;
    const groupId = genId();
    updateSelectedStyle({});
    // For MVP, groupId is stored; grouping logic simplified.
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide?.id);
    const el = slide?.elements.find((e) => e.id === selectedElId);
    if (el) {
      el.groupId = groupId;
      pushHistory(next);
    }
  };

  const ungroupSelected = () => {
    if (!selectedEl) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide?.id);
    const el = slide?.elements.find((e) => e.id === selectedElId);
    if (el) {
      el.groupId = undefined;
      pushHistory(next);
    }
  };

  const alignSelected = (mode: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
    if (!selectedEl || !currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    const el = slide?.elements.find((e) => e.id === selectedElId);
    if (!el) return;
    if (mode === 'left') el.x = 0;
    if (mode === 'center') el.x = (canvasW - el.w) / 2;
    if (mode === 'right') el.x = canvasW - el.w;
    if (mode === 'top') el.y = 0;
    if (mode === 'middle') el.y = (canvasH - el.h) / 2;
    if (mode === 'bottom') el.y = canvasH - el.h;
    pushHistory(next);
  };

  const distributeSelected = (axis: 'h' | 'v') => {
    if (!selectedEl || !currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    const el = slide?.elements.find((e) => e.id === selectedElId);
    if (!el) return;
    if (axis === 'h') el.x = (canvasW - el.w) / 2;
    else el.y = (canvasH - el.h) / 2;
    pushHistory(next);
  };

  const rotateSelected = (deg: number) => {
    if (!selectedEl) return;
    const current = selectedEl.style?.rotation || 0;
    updateSelectedStyle({ rotation: current + deg });
  };

  const flipSelected = (axis: 'h' | 'v') => {
    if (!selectedEl) return;
    if (axis === 'h') updateSelectedStyle({ flipH: !selectedEl.style?.flipH });
    else updateSelectedStyle({ flipV: !selectedEl.style?.flipV });
  };

  const setSlideBg = (bg: string) => {
    if (!currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    if (slide) {
      slide.bg = bg;
      pushHistory(next);
    }
  };

  // -----------------------------------------------------------------------
  // Design / transitions / animations
  // -----------------------------------------------------------------------
  const setTheme = (theme: string) => {
    const next = clone(data);
    next.theme = theme;
    pushHistory(next);
  };

  const setSlideSize = (size: SlidesData['slideSize']) => {
    const next = clone(data);
    next.slideSize = size;
    pushHistory(next);
  };

  const setMasterSlide = (master: MasterSlide) => {
    const next = clone(data);
    next.masterSlide = master;
    pushHistory(next);
  };

  const setTransition = (t: Transition) => {
    if (!currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    if (slide) {
      slide.transition = t;
      pushHistory(next);
    }
  };

  const applyTransitionToAll = () => {
    if (!currentSlide) return;
    const t = currentSlide.transition;
    const next = clone(data);
    next.slides.forEach((s) => { s.transition = { ...t }; });
    pushHistory(next);
  };

  const [draftAnimation, setDraftAnimation] = useState<Animation>({
    type: 'fade', trigger: 'onClick', duration: 0.5, delay: 0, order: 1,
  });

  const applyAnimationToSelected = () => {
    if (!selectedEl || !currentSlide) return;
    const next = clone(data);
    const slide = next.slides.find((s) => s.id === currentSlide.id);
    const el = slide?.elements.find((e) => e.id === selectedElId);
    if (el) {
      el.animation = { ...draftAnimation };
      pushHistory(next);
    }
  };

  const animatedElements = useMemo(() => {
    return (currentSlide?.elements || [])
      .filter((e) => e.animation)
      .sort((a, b) => (a.animation!.order - b.animation!.order))
      .map((e) => ({ id: e.id, text: e.type === 'text' ? (e.content || '').slice(0, 30) : e.type, animation: e.animation! }));
  }, [currentSlide]);

  // -----------------------------------------------------------------------
  // Citations
  // -----------------------------------------------------------------------
  const addCitation = (id: number) => {
    if (data.citations.includes(id)) return;
    const next = clone(data);
    next.citations.push(id);
    pushHistory(next);
  };

  const removeCitation = (id: number) => {
    const next = clone(data);
    next.citations = next.citations.filter((c) => c !== id);
    pushHistory(next);
  };

  const generateReferencesSlide = (style: 'apa' | 'mla' | 'ieee' | 'nature' = 'apa') => {
    const refs = data.citations
      .map((id) => literature.find((l) => l.id === id))
      .filter(Boolean)
      .map((l) => formatCitation(style, { title: l!.title, authors: l!.authors, journal: l!.journal, year: l!.year, doi: l!.doi }));

    const next = clone(data);
    const idx = next.slides.findIndex((s) => s.id === selectedSlideId);
    const newSlide: Slide = {
      id: genId(),
      bg: next.masterSlide?.bg || '#ffffff',
      layout: 'title-only',
      notes: '',
      transition: { type: 'fade', duration: 0.5 },
      hidden: false,
      elements: [
        {
          id: genId(),
          type: 'text',
          x: 40,
          y: 30,
          w: canvasW - 80,
          h: 60,
          content: lang === 'zh' ? '参考文献' : 'References',
          style: { fontSize: 32, bold: true, align: 'center', color: next.masterSlide?.titleColor || '#0f172a' },
        },
        {
          id: genId(),
          type: 'text',
          x: 60,
          y: 110,
          w: canvasW - 120,
          h: canvasH - 140,
          content: refs.length ? refs.map((r, i) => `${i + 1}. ${r}`).join('\n') : (lang === 'zh' ? '未找到文献。' : 'No references found.'),
          style: { fontSize: 14, align: 'left', color: next.masterSlide?.bodyColor || '#475569' },
        },
      ],
    };
    next.slides.splice(idx + 1, 0, newSlide);
    pushHistory(next);
    setSelectedSlideId(newSlide.id);
  };

  // -----------------------------------------------------------------------
  // Mouse drag / resize
  // -----------------------------------------------------------------------
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current || !currentSlide) return;
      const { elId, startX, startY, origX, origY, origW, origH, mode } = dragRef.current;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const next = clone(data);
      const slide = next.slides.find((s) => s.id === currentSlide.id);
      const el = slide?.elements.find((ee) => ee.id === elId);
      if (!el) return;

      if (mode === 'move') {
        el.x = Math.max(0, Math.min(canvasW - el.w, origX + dx));
        el.y = Math.max(0, Math.min(canvasH - el.h, origY + dy));
      } else {
        el.w = Math.max(20, origW + dx);
        el.h = Math.max(20, origH + dy);
      }
      setData(next);
    };
    const onUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        pushHistory(data);
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [currentSlide, data, pushHistory, canvasW, canvasH]);

  // -----------------------------------------------------------------------
  // Keyboard shortcuts
  // -----------------------------------------------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (presenterMode !== 'none') return;
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedElId && !editingElId) deleteSelected();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presenterMode, selectedElId, editingElId]);

  // -----------------------------------------------------------------------
  // Save / export
  // -----------------------------------------------------------------------
  const handleReturnToMain = () => {
    confirmClose(() => {
      if (initial?.id) returnAndReembed(initial.id);
    });
  };

  const handleClose = () => confirmClose(onClose);

  const handleExportPptx = async () => {
    try {
      const blob = await slidesToPptxBlob(data, title);
      const filename = `${safeFileName(title)}.pptx`;
      const saved = await saveFile(filename, blob, [{ name: 'PowerPoint', extensions: ['pptx'] }]);
      notifySaved(saved, filename);
    } catch (err) {
      console.error(err);
      showNotice(lang === 'zh' ? 'PPTX 导出失败' : 'PPTX export failed');
    }
  };

  const handleExportPdf = async () => {
    if (!pdfContainerRef.current) return;
    try {
      const { blob, filename } = await slidesToPdfBlob(pdfContainerRef.current, title);
      const saved = await saveFile(filename, blob, [{ name: 'PDF', extensions: ['pdf'] }]);
      notifySaved(saved, filename);
    } catch (err) {
      console.error(err);
      showNotice(lang === 'zh' ? 'PDF 导出失败' : 'PDF export failed');
    }
  };

  const handleExportReproBundle = async () => {
    const doc: Protocol = initial ?? {
      id: 0,
      title: title.trim() || untitled,
      description: JSON.stringify(data),
      docType: 'slides',
      projectId: null,
      category: '',
      steps: [],
      tags: [],
      createdAt: new Date().toISOString(),
    };
    try {
      const blob = await exportReproducibilityBundle(doc, protocols, literature, lang);
      const filename = `${safeFileName(title)}_bundle.zip`;
      const saved = await saveFile(filename, blob, [{ name: 'ZIP', extensions: ['zip'] }]);
      notifySaved(saved, filename);
    } catch (err) {
      console.error(err);
      showNotice(lang === 'zh' ? '可重复性包导出失败' : 'Reproducibility bundle export failed');
    }
  };

  const handlePasteChart = async () => {
    const obj = await readLabSpindleClipboardItems();
    if (!obj || (obj.type !== 'chart' && obj.type !== 'image')) {
      showNotice(lang === 'zh' ? '剪贴板中没有图表' : 'No chart found on clipboard');
      return;
    }
    const payload = obj.payload as { src?: string; title?: string; width?: number; height?: number };
    if (!payload.src) {
      showNotice(lang === 'zh' ? '图表数据无效' : 'Invalid chart data');
      return;
    }
    const el: SlideElement = {
      id: genId(),
      type: 'chart',
      x: canvasW / 2 - 120,
      y: canvasH / 2 - 90,
      w: payload.width || 240,
      h: payload.height || 180,
      src: payload.src,
      content: payload.title,
    };
    insertElement(el);
    showNotice(lang === 'zh' ? '已粘贴图表' : 'Chart pasted');
  };

  // -----------------------------------------------------------------------
  // Render helpers
  // -----------------------------------------------------------------------
  const startDrag = (e: React.MouseEvent, el: SlideElement, mode: 'move' | 'resize-se') => {
    e.stopPropagation();
    if (editingElId) return;
    setSelectedElId(el.id);
    dragRef.current = {
      elId: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.w,
      origH: el.h,
      mode,
    };
  };

  const animationClass = (el: SlideElement): string => {
    if (!el.animation || viewMode !== 'normal') return '';
    return `animation-${el.animation.type}`;
  };

  const renderSlide = (slide: Slide, scale = 1, interactive = false, isThumb = false) => {
    const master = data.masterSlide;
    return (
      <div
        key={slide.id}
        className={`relative overflow-hidden ${isThumb ? '' : 'shadow-lg'} ${interactive ? '' : `slide-transition-${slide.transition?.type || 'none'}`}`}
        style={{
          width: canvasW * scale,
          height: canvasH * scale,
          background: slide.bg || master?.bg || '#ffffff',
        }}
        onClick={(e) => {
          if (interactive && e.target === e.currentTarget) {
            setSelectedElId(null);
            setEditingElId(null);
          }
        }}
      >
        {interactive && viewMode === 'master' && (
          <>
            <div
              className="absolute pointer-events-none font-bold"
              style={{ left: 40 * scale, top: 40 * scale, color: master?.titleColor, fontFamily: master?.fontFamily, fontSize: 32 * scale }}
            >
              {lang === 'zh' ? '母版标题占位符' : 'Master Title Placeholder'}
            </div>
            <div
              className="absolute pointer-events-none"
              style={{ left: 40 * scale, top: 120 * scale, color: master?.bodyColor, fontFamily: master?.fontFamily, fontSize: 18 * scale }}
            >
              {lang === 'zh' ? '母版正文占位符' : 'Master Body Placeholder'}
            </div>
            {master?.footer && (
              <div
                className="absolute pointer-events-none text-xs"
                style={{ left: 0, bottom: 8 * scale, width: canvasW * scale, textAlign: 'center', color: master?.bodyColor }}
              >
                {master.footer}
              </div>
            )}
            {master?.logo && (
              <img src={master.logo} alt="logo" className="absolute pointer-events-none object-contain" style={{ right: 20 * scale, bottom: 20 * scale, width: 60 * scale, height: 40 * scale }} />
            )}
          </>
        )}
        {slide.elements.map((el) => {
          const isSelected = interactive && selectedElId === el.id;
          const common = {
            position: 'absolute' as const,
            left: el.x * scale,
            top: el.y * scale,
            width: el.w * scale,
            height: el.h * scale,
          };
          const transform = [
            el.style?.rotation ? `rotate(${el.style.rotation}deg)` : '',
            el.style?.flipH ? 'scaleX(-1)' : '',
            el.style?.flipV ? 'scaleY(-1)' : '',
          ].filter(Boolean).join(' ') || undefined;

          if (el.type === 'text') {
            return (
              <div
                key={el.id}
                className={animationClass(el)}
                style={{
                  ...common,
                  fontSize: (el.style?.fontSize || 18) * scale,
                  fontWeight: el.style?.bold ? 'bold' : 'normal',
                  fontStyle: el.style?.italic ? 'italic' : 'normal',
                  textDecoration: el.style?.underline ? 'underline' : 'none',
                  color: el.style?.color || master?.bodyColor || '#0f172a',
                  backgroundColor: el.style?.backgroundColor || 'transparent',
                  textAlign: el.style?.align || 'left',
                  outline: isSelected ? '2px solid #0284c7' : 'none',
                  padding: 4 * scale,
                  lineHeight: 1.3,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  cursor: interactive ? (editingElId === el.id ? 'text' : 'move') : 'default',
                  transform,
                  transformOrigin: 'center',
                  fontFamily: master?.fontFamily,
                }}
                onMouseDown={(e) => interactive && startDrag(e, el, 'move')}
                onClick={(e) => {
                  e.stopPropagation();
                  if (interactive) setSelectedElId(el.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (interactive) setEditingElId(el.id);
                }}
              >
                {editingElId === el.id && interactive ? (
                  <div
                    contentEditable
                    suppressContentEditableWarning
                    className="w-full h-full outline-none"
                    style={{ textAlign: el.style?.align || 'left' }}
                    onBlur={() => {
                      setEditingElId(null);
                      pushContentChange();
                    }}
                    onInput={(e) => updateSelectedContent(e.currentTarget.innerText)}
                    dangerouslySetInnerHTML={{ __html: (el.content || '').replace(/\n/g, '<br/>') }}
                  />
                ) : (
                  renderTextContent(el, scale)
                )}
              </div>
            );
          }

          if (el.type === 'image' || el.type === 'chart' || el.type === 'equation') {
            if (!el.src) return null;
            return (
              <div
                key={el.id}
                className={animationClass(el)}
                style={{ ...common, outline: isSelected ? '2px solid #0284c7' : 'none', transform, transformOrigin: 'center' }}
                onMouseDown={(e) => interactive && startDrag(e, el, 'move')}
                onClick={(e) => { e.stopPropagation(); if (interactive) setSelectedElId(el.id); }}
              >
                <img src={el.src} alt="" className="w-full h-full object-contain" draggable={false} />
              </div>
            );
          }

          if (el.type === 'table') {
            const rows = Array.isArray(el.data) ? el.data as string[][] : [[el.content || '']];
            return (
              <div
                key={el.id}
                className={animationClass(el)}
                style={{ ...common, outline: isSelected ? '2px solid #0284c7' : 'none', transform, transformOrigin: 'center' }}
                onMouseDown={(e) => interactive && startDrag(e, el, 'move')}
                onClick={(e) => { e.stopPropagation(); if (interactive) setSelectedElId(el.id); }}
              >
                <table className="w-full h-full border-collapse text-xs" style={{ color: el.style?.color || '#0f172a' }}>
                  <tbody>
                    {rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          <td
                            key={c}
                            className="p-1"
                            style={{
                              border: `${(el.style?.borderWidth || 1) * scale}px solid ${el.style?.borderColor || '#475569'}`,
                              textAlign: el.style?.align || 'left',
                              backgroundColor: el.style?.backgroundColor || 'transparent',
                            }}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          if (el.type === 'rect') {
            return (
              <div
                key={el.id}
                className={animationClass(el)}
                style={{
                  ...common,
                  backgroundColor: el.style?.backgroundColor || 'transparent',
                  border: `${(el.style?.borderWidth || 1) * scale}px solid ${el.style?.borderColor || '#475569'}`,
                  borderRadius: el.style?.borderRadius ? el.style.borderRadius * scale : 0,
                  outline: isSelected ? '2px solid #0284c7' : 'none',
                  transform,
                  transformOrigin: 'center',
                }}
                onMouseDown={(e) => interactive && startDrag(e, el, 'move')}
                onClick={(e) => { e.stopPropagation(); if (interactive) setSelectedElId(el.id); }}
              />
            );
          }

          if (el.type === 'circle') {
            return (
              <div
                key={el.id}
                className={animationClass(el)}
                style={{
                  ...common,
                  backgroundColor: el.style?.backgroundColor || 'transparent',
                  border: `${(el.style?.borderWidth || 1) * scale}px solid ${el.style?.borderColor || '#475569'}`,
                  borderRadius: '50%',
                  outline: isSelected ? '2px solid #0284c7' : 'none',
                  transform,
                  transformOrigin: 'center',
                }}
                onMouseDown={(e) => interactive && startDrag(e, el, 'move')}
                onClick={(e) => { e.stopPropagation(); if (interactive) setSelectedElId(el.id); }}
              />
            );
          }

          if (el.type === 'line') {
            return (
              <div
                key={el.id}
                className={animationClass(el)}
                style={{ ...common, outline: isSelected ? '2px solid #0284c7' : 'none', transform, transformOrigin: 'center' }}
                onMouseDown={(e) => interactive && startDrag(e, el, 'move')}
                onClick={(e) => { e.stopPropagation(); if (interactive) setSelectedElId(el.id); }}
              >
                <div
                  style={{
                    width: '100%',
                    height: (el.style?.borderWidth || 2) * scale,
                    backgroundColor: el.style?.borderColor || el.style?.color || '#475569',
                    marginTop: (el.h * scale) / 2,
                  }}
                />
              </div>
            );
          }

          if (el.type === 'arrow') {
            return (
              <div
                key={el.id}
                className={animationClass(el)}
                style={{ ...common, outline: isSelected ? '2px solid #0284c7' : 'none', transform, transformOrigin: 'center' }}
                onMouseDown={(e) => interactive && startDrag(e, el, 'move')}
                onClick={(e) => { e.stopPropagation(); if (interactive) setSelectedElId(el.id); }}
              >
                <svg width="100%" height="100%" viewBox={`0 0 ${el.w} ${el.h}`} preserveAspectRatio="none">
                  <defs>
                    <marker id={`arrowhead-${el.id}`} markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                      <polygon points="0 0, 10 3.5, 0 7" fill={el.style?.borderColor || el.style?.color || '#475569'} />
                    </marker>
                  </defs>
                  <line
                    x1="0" y1={el.h / 2}
                    x2={el.w} y2={el.h / 2}
                    stroke={el.style?.borderColor || el.style?.color || '#475569'}
                    strokeWidth={el.style?.borderWidth || 2}
                    markerEnd={`url(#arrowhead-${el.id})`}
                  />
                </svg>
              </div>
            );
          }

          return null;
        })}
        {interactive && selectedEl && viewMode !== 'master' && (
          <div
            style={{
              position: 'absolute',
              left: selectedEl.x * scale,
              top: selectedEl.y * scale,
              width: selectedEl.w * scale,
              height: selectedEl.h * scale,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                position: 'absolute',
                right: -4 * scale,
                bottom: -4 * scale,
                width: 8 * scale,
                height: 8 * scale,
                backgroundColor: '#0284c7',
                cursor: 'se-resize',
                pointerEvents: 'auto',
              }}
              onMouseDown={(e) => startDrag(e, selectedEl, 'resize-se')}
            />
          </div>
        )}
      </div>
    );
  };

  function renderTextContent(el: SlideElement, scale: number) {
    if (!el.content) return null;
    if (el.style?.numbered) {
      return el.content.split('\n').map((line, i) => (
        <div key={i} style={{ display: 'flex', gap: 8 * scale }}>
          <span>{i + 1}.</span>
          <span>{line}</span>
        </div>
      ));
    }
    if (el.style?.bullet) {
      return el.content.split('\n').map((line, i) => (
        <div key={i} style={{ display: 'flex', gap: 8 * scale }}>
          <span>•</span>
          <span>{line}</span>
        </div>
      ));
    }
    return el.content;
  }

  // -----------------------------------------------------------------------
  // Subviews
  // -----------------------------------------------------------------------
  const renderWorkspace = () => {
    if (viewMode === 'sorter') {
      return (
        <div className="flex-1 overflow-auto p-4">
          <div className="slide-sorter-grid">
            {data.slides.map((slide, idx) => (
              <div
                key={slide.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('idx', String(idx))}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = parseInt(e.dataTransfer.getData('idx'), 10);
                  if (!Number.isNaN(from)) moveSlide(from, idx);
                }}
                onClick={() => { setSelectedSlideId(slide.id); setSelectedElId(null); setEditingElId(null); }}
                className={`cursor-pointer border-2 rounded overflow-hidden ${selectedSlideId === slide.id ? 'border-spindle-500' : 'border-transparent hover:border-ink-200'}`}
              >
                {renderSlide(slide, THUMB_W / canvasW, false, true)}
                <div className="text-[10px] text-ink-400 text-center mt-0.5 flex justify-between px-2">
                  <span>{idx + 1}</span>
                  {slide.hidden && <span className="text-ink-300">{lang === 'zh' ? '隐藏' : 'Hidden'}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (viewMode === 'notes') {
      return (
        <div className="flex-1 overflow-auto p-6 flex flex-col gap-4">
          <div className="flex justify-center">
            {currentSlide && renderSlide(currentSlide, Math.min(
              (window.innerWidth * 0.5) / canvasW,
              0.45
            ), false)}
          </div>
          <div className="flex-1 min-h-0 flex flex-col">
            <label className="label">{lang === 'zh' ? '演讲者备注' : 'Speaker Notes'}</label>
            <textarea
              className="textarea flex-1"
              value={currentSlide?.notes || ''}
              onChange={(e) => updateSlideNotes(e.target.value)}
            />
          </div>
        </div>
      );
    }

    if (viewMode === 'master') {
      return (
        <div className="flex-1 flex items-center justify-center overflow-auto bg-ink-100/50 rounded-lg" ref={canvasWrapRef}>
          {currentSlide && renderSlide({ ...currentSlide, elements: [] }, 1, true)}
        </div>
      );
    }

    return (
      <div className="flex-1 flex overflow-hidden min-h-0 gap-4">
        <div className="w-52 shrink-0 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-ink-500">{lang === 'zh' ? '幻灯片' : 'Slides'}</span>
            <div className="flex gap-1">
              <button onClick={addSlide} className="p-1 rounded hover:bg-ink-100 text-ink-500" title="Add slide"><Plus className="w-3.5 h-3.5" /></button>
              <button onClick={duplicateSlide} className="p-1 rounded hover:bg-ink-100 text-ink-500" title="Duplicate"><Copy className="w-3.5 h-3.5" /></button>
              <button onClick={deleteSlide} disabled={data.slides.length <= 1} className="p-1 rounded hover:bg-red-100 text-ink-500 disabled:opacity-30" title="Delete slide"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {data.slides.map((slide, idx) => (
              <div
                key={slide.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('idx', String(idx))}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = parseInt(e.dataTransfer.getData('idx'), 10);
                  if (!Number.isNaN(from)) moveSlide(from, idx);
                }}
                onClick={() => { setSelectedSlideId(slide.id); setSelectedElId(null); setEditingElId(null); }}
                className={`cursor-pointer border-2 rounded overflow-hidden ${selectedSlideId === slide.id ? 'border-spindle-500' : 'border-transparent hover:border-ink-200'}`}
              >
                {renderSlide(slide, THUMB_W / canvasW, false, true)}
                <div className="text-[10px] text-ink-400 text-center mt-0.5">{idx + 1}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center overflow-auto bg-ink-100/50 rounded-lg" ref={canvasWrapRef}>
          {currentSlide && renderSlide(currentSlide, 1, true)}
        </div>
      </div>
    );
  };

  // -----------------------------------------------------------------------
  // Dialogs
  // -----------------------------------------------------------------------
  const renderDialogs = () => (
    <>
      {showImageDialog && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setShowImageDialog(false)} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-sm p-5 border border-[var(--border-color)]">
            <h4 className="font-semibold text-ink-900 mb-3">{lang === 'zh' ? '插入图片' : 'Insert Image'}</h4>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) addImageFile(f); if (fileRef.current) fileRef.current.value = ''; setShowImageDialog(false); }} />
            <button type="button" onClick={() => fileRef.current?.click()} className="w-full btn-primary justify-center mb-4">
              {lang === 'zh' ? '上传本地图片' : 'Upload Local Image'}
            </button>
            <div className="flex items-center gap-2 mb-3">
              <div className="flex-1 h-px bg-[var(--border-color)]" />
              <span className="text-xs text-ink-400">{lang === 'zh' ? '或使用图片链接' : 'or use an image URL'}</span>
              <div className="flex-1 h-px bg-[var(--border-color)]" />
            </div>
            <div className="flex gap-2">
              <input className="input flex-1" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { addImageUrl(imgUrl); setShowImageDialog(false); } }} />
              <button type="button" onClick={() => { addImageUrl(imgUrl); setShowImageDialog(false); }} className="btn-secondary text-xs shrink-0">{lang === 'zh' ? '插入' : 'Insert'}</button>
            </div>
            <div className="flex justify-end mt-4">
              <button type="button" onClick={() => setShowImageDialog(false)} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
            </div>
          </div>
        </div>
      )}
      {showMasterDialog && (
        <MasterSlideDialog
          master={data.masterSlide}
          lang={lang}
          onChange={setMasterSlide}
          onClose={() => setShowMasterDialog(false)}
        />
      )}
      {showEquationDialog && (
        <EquationDialog
          lang={lang}
          onInsert={insertElement}
          onClose={() => setShowEquationDialog(false)}
        />
      )}
      {showChartDialog && (
        <ChartPickerDialog
          lang={lang}
          onInsert={insertElement}
          onClose={() => setShowChartDialog(false)}
        />
      )}
      {showConferenceDialog && (
        <ConferenceTemplateDialog
          lang={lang}
          onApply={(patch) => {
            const next = clone(data);
            if (patch.theme) next.theme = patch.theme;
            if (patch.slideSize) next.slideSize = patch.slideSize;
            if (patch.masterSlide) next.masterSlide = patch.masterSlide;
            pushHistory(next);
          }}
          onClose={() => setShowConferenceDialog(false)}
        />
      )}
    </>
  );

  // -----------------------------------------------------------------------
  // Ribbon content
  // -----------------------------------------------------------------------
  const renderRibbonContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <HomeTab
            lang={lang}
            selectedEl={selectedEl}
            onAddSlide={addSlide}
            onDuplicateSlide={duplicateSlide}
            onDeleteSlide={deleteSlide}
            onHideSlide={hideSlide}
            onApplyLayout={applyLayout}
            onAddElement={addElement}
            onUpdateStyle={updateSelectedStyle}
            onBringForward={bringForward}
            onSendBackward={sendBackward}
            onDeleteSelected={deleteSelected}
            onGroup={groupSelected}
            onUngroup={ungroupSelected}
            onAlign={alignSelected}
            onDistribute={distributeSelected}
            onRotate={rotateSelected}
            onFlip={flipSelected}
          />
        );
      case 'insert':
        return (
          <InsertTab
            lang={lang}
            onAddImageFile={addImageFile}
            onAddImageUrl={addImageUrl}
            onInsertTable={insertTable}
            onInsertChart={() => setShowChartDialog(true)}
            onInsertEquation={() => setShowEquationDialog(true)}
            onAddTextBox={() => addElement('text')}
            onAddShape={(type) => addElement(type)}
            onInsertSmartArt={insertSmartArt}
            onOpenConferenceTemplate={() => setShowConferenceDialog(true)}
            onPasteChart={handlePasteChart}
          />
        );
      case 'design':
        return (
          <DesignTab
            lang={lang}
            theme={data.theme}
            slideSize={data.slideSize}
            onChangeTheme={setTheme}
            onChangeSlideSize={setSlideSize}
            onChangeBackground={setSlideBg}
            onOpenMasterSlideDialog={() => setShowMasterDialog(true)}
          />
        );
      case 'transitions':
        return (
          <TransitionsTab
            lang={lang}
            transition={currentSlide?.transition || { type: 'none', duration: 0.5 }}
            onChange={setTransition}
            onApplyToAll={applyTransitionToAll}
          />
        );
      case 'animations':
        return (
          <AnimationsTab
            lang={lang}
            selectedEl={selectedEl}
            animatedElements={animatedElements}
            animation={draftAnimation}
            onAnimationChange={setDraftAnimation}
            onApplyToSelected={applyAnimationToSelected}
          />
        );
      case 'view':
        return (
          <ViewTab
            lang={lang}
            mode={viewMode}
            onChange={setViewMode}
          />
        );
      case 'references':
        return (
          <ReferencesTab
            lang={lang}
            citations={data.citations}
            onGenerateReferences={generateReferencesSlide}
            onAddCitation={addCitation}
            onRemoveCitation={removeCitation}
          />
        );
      case 'labspindle':
        return (
          <LabSpindleTab
            lang={lang}
            onOpenConferenceTemplate={() => setShowConferenceDialog(true)}
          />
        );
      default:
        return null;
    }
  };

  // -----------------------------------------------------------------------
  // Main render
  // -----------------------------------------------------------------------
  return (
    <div className={inline ? 'flex flex-col flex-1 h-full min-h-0' : 'fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4'}>
      {!inline && <div className="absolute inset-0 bg-ink-950/60" onClick={handleClose} />}
      <div className={inline ? 'relative bg-[var(--bg-card)] flex flex-col flex-1 h-full min-h-0' : 'relative bg-[var(--bg-card)] rounded-xl shadow-2xl w-full max-w-7xl h-[92vh] flex flex-col overflow-hidden border border-[var(--border-color)]'}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-color)] shrink-0">
          <div className="flex items-center gap-2">
            <Presentation className="w-5 h-5 text-spindle-600" />
            <h3 className="text-lg font-semibold text-ink-900">
              {initial ? (lang === 'zh' ? '编辑幻灯片' : 'Edit Slides') : (lang === 'zh' ? '新幻灯片' : 'New Slides')}
              {dirty && <span className="ml-2 text-[var(--warning)]">●</span>}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setPresenterMode('presenter')} className="btn-secondary text-xs py-1.5 px-2.5">
              <Play className="w-3.5 h-3.5" /> {lang === 'zh' ? '放映' : 'Present'}
            </button>
            <button onClick={() => setPresenterMode('slideshow')} className="btn-secondary text-xs py-1.5 px-2.5" title="Slideshow">
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button onClick={handleExportPptx} className="btn-secondary text-xs py-1.5 px-2.5">
              <FileDown className="w-3.5 h-3.5" /> PPTX
            </button>
            <button onClick={handleExportPdf} className="btn-secondary text-xs py-1.5 px-2.5">
              <FileDown className="w-3.5 h-3.5" /> PDF
            </button>
            <button onClick={handleExportReproBundle} className="btn-secondary text-xs py-1.5 px-2.5">
              <Package className="w-3.5 h-3.5" /> {lang === 'zh' ? '可重复性包' : 'Repro Bundle'}
            </button>
            <button onClick={handleSaveAs} disabled={saving} className="btn-secondary text-xs py-1.5 px-2.5">
              <FilePlus className="w-3.5 h-3.5" /> {lang === 'zh' ? '另存为' : 'Save As'}
            </button>
            <button onClick={handleSave} disabled={saving || !dirty} className="btn-primary text-xs py-1.5 px-2.5">
              <Save className="w-3.5 h-3.5" /> {lang === 'zh' ? '保存' : 'Save'}
            </button>
            <DetachedWindowButton docId={initial?.id} filePath={initial?.filePath} onPoppedOut={handleClose} onReturnToMain={handleReturnToMain} inline={inline} />
            <button onClick={handleClose} className="text-ink-400 hover:text-ink-700 p-1"><X className="w-5 h-5" /></button>
          </div>
        </div>

        {notice && (
          <div className="shrink-0 bg-emerald-50 border-b border-emerald-200 px-5 py-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-sm text-emerald-700">{notice}</span>
          </div>
        )}

        {saveNotice && (
          <div className="shrink-0 bg-emerald-50 border-b border-emerald-200 px-5 py-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-sm text-emerald-700">{saveNotice}</span>
          </div>
        )}

        {/* Ribbon */}
        <div className="shrink-0 pt-2">
          <SlidesRibbon active={activeTab} lang={lang} onChange={setActiveTab} />
          {renderRibbonContent()}
        </div>

        {/* Body */}
        <div className="flex-1 flex overflow-hidden min-h-0 px-5 py-4">
          {renderWorkspace()}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--border-color)] flex justify-between items-center shrink-0 bg-[var(--bg-page)]">
          {initial && onDelete ? (
            <button type="button" onClick={() => onDelete(initial.id)} className="btn-danger text-xs py-2"><Trash2 className="w-4 h-4" /> {lang === 'zh' ? '删除' : 'Delete'}</button>
          ) : <span />}
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-ink-500 cursor-pointer">
              <input
                type="checkbox"
                checked={viewMode === 'notes'}
                onChange={(e) => setViewMode(e.target.checked ? 'notes' : 'normal')}
                className="rounded border-[var(--border-color)]"
              />
              {lang === 'zh' ? '备注' : 'Notes'}
            </label>
            <div className="text-xs text-ink-400">
              {data.slides.length} {lang === 'zh' ? '张幻灯片' : 'slides'}
            </div>
            <button type="button" onClick={handleClose} className="btn-ghost text-xs py-2">{lang === 'zh' ? '取消' : 'Cancel'}</button>
            <button type="button" onClick={handleSave} disabled={saving || !dirty} className="btn-primary text-xs py-2">
              <Save className="w-4 h-4" />
              {lang === 'zh' ? '保存' : 'Save'}
            </button>
          </div>
        </div>
      </div>

      {renderDialogs()}

      <DirtyConfirmDialog
        open={showConfirm}
        lang={lang}
        onSave={onConfirmSave}
        onDiscard={onConfirmDiscard}
        onCancel={onConfirmCancel}
      />

      {/* Presenter / Slideshow */}
      {presenterMode === 'presenter' && (
        <PresenterView
          slides={data.slides}
          startIndex={data.slides.findIndex((s) => s.id === selectedSlideId)}
          renderSlide={renderSlide}
          lang={lang}
          onExit={() => setPresenterMode('none')}
        />
      )}
      {presenterMode === 'slideshow' && (
        <SlideShow
          slides={data.slides}
          startIndex={data.slides.findIndex((s) => s.id === selectedSlideId)}
          renderSlide={renderSlide}
          lang={lang}
          onExit={() => setPresenterMode('none')}
        />
      )}

      {/* Hidden PDF container */}
      <div ref={pdfContainerRef} className="fixed left-0 top-0 -z-10 opacity-0 pointer-events-none">
        {data.slides.map((slide) => (
          <div key={slide.id} className="mb-4">
            {renderSlide(slide, 1, false)}
          </div>
        ))}
      </div>
    </div>
  );
}
