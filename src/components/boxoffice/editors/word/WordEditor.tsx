// =====================================================================
// BoxOffice — Ribbon-based Scientific Manuscript Editor (TipTap)
// =====================================================================

import 'katex/dist/katex.min.css';
import { useState, useMemo, useRef, useEffect } from 'react';
import { useStore } from '@/stores';
import type { Protocol } from '@/types';
import { saveFile } from '@/lib/tauri';
import { useEditor, EditorContent } from '@tiptap/react';
import { useLabDocEditor } from '@/lib/useLabDocEditor';
import { defaultFileName } from '@/lib/fileFormats';
import { DirtyConfirmDialog } from '@/components/DirtyConfirmDialog';
import { readLabSpindleObject } from '../../lib/clipboard';
import { exportReproducibilityBundle } from '../../lib/bundleExport';
import { wordDocToPlainText } from '../../lib/aiContext';
import StarterKit from '@tiptap/starter-kit';
import { TextAlign } from '@tiptap/extension-text-align';
import { Underline } from '@tiptap/extension-underline';
import { Subscript } from '@tiptap/extension-subscript';
import { Superscript } from '@tiptap/extension-superscript';
import { Color } from '@tiptap/extension-color';
import { Highlight } from '@tiptap/extension-highlight';
import { TextStyle } from '@tiptap/extension-text-style';
import { FontFamily } from '@tiptap/extension-font-family';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import { Link as TLink } from '@tiptap/extension-link';
import { CharacterCount } from '@tiptap/extension-character-count';
import { Placeholder } from '@tiptap/extension-placeholder';
import { Dropcursor } from '@tiptap/extension-dropcursor';
import { Mathematics } from '@tiptap/extension-mathematics';
import {
  Table as TTable, TableRow, TableHeader, TableCell,
} from '@tiptap/extension-table';
import { Image as TImage } from '@tiptap/extension-image';

import {
  X, Trash2, FileDown, Loader2, CheckCircle2, Save, FilePlus, Printer, History,
} from 'lucide-react';

import { Ribbon, type RibbonTab } from './Ribbon';
import { StatusBar } from './StatusBar';
import { DetachedWindowButton } from '@/components/DetachedWindowButton';
import { returnAndReembed } from '@/lib/detachedWindow';
import { CitationNode, getOrderedCitationIds } from './extensions/CitationNode';
import { PageBreak } from './extensions/PageBreak';
import { Footnote, Caption, CrossRef, TOC, CommentMark } from './extensions/AcademicNodes';
import { TrackedInsert, TrackedDelete, TrackChanges } from './extensions/trackChanges';
import { Pagination } from './extensions/pagination';
import {
  FootnoteDialog, CaptionDialog, CrossRefDialog, StylesDialog, HistoryDialog, CropDialog,
  type CaptionInfo, type ParagraphStyle, type DocVersion,
} from './dialogs/AcademicDialogs';
import { CommentsPanel, type CommentItem } from './panels/CommentsPanel';
import { FindReplaceDialog } from './dialogs/FindReplaceDialog';
import { EquationDialog } from './dialogs/EquationDialog';
import { CitationDialog } from './dialogs/CitationDialog';
import { TemplateDialog } from './dialogs/TemplateDialog';
import { JournalPresetDialog } from './dialogs/JournalPresetDialog';
import { DEFAULT_LAYOUT, type LayoutConfig } from './presets/journalFormats';
import { exportDocx } from './export/docxExport';
import { exportHtml } from './export/htmlExport';
import { exportPdf } from './export/pdfExport';
import { exportMarkdown } from './export/markdownExport';

const safeName = (base: string) =>
  base.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 50) || 'document';

/** AI context helper for Word documents. */
export function getDocumentContext(
  title: string,
  description: string,
  projectName?: string,
): string {
  let body = '';
  try {
    body = wordDocToPlainText(JSON.parse(description));
  } catch {
    body = description;
  }
  const lines = [
    `Title: ${title}`,
    `Type: word`,
    `Project: ${projectName || 'none'}`,
    '---',
    body,
  ];
  return lines.join('\n');
}

function parseInitialContent(description?: string): object | string {
  if (!description || !description.trim()) return '<p></p>';
  try {
    const parsed = JSON.parse(description);
    if (parsed && typeof parsed === 'object' && parsed.type === 'doc') {
      return parsed;
    }
  } catch {
    // fall through to HTML fallback
  }
  return description;
}

/** Image with a text-wrap attribute (none / left / right float). */
const WrappedImage = TImage.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      wrap: {
        default: 'none',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-wrap') || 'none',
        renderHTML: (attrs: Record<string, any>) =>
          attrs.wrap && attrs.wrap !== 'none'
            ? { 'data-wrap': attrs.wrap, class: `img-wrap-${attrs.wrap}` }
            : {},
      },
    };
  },
});

const STYLES_KEY = 'labspindle_word_styles';
function loadStyles(): ParagraphStyle[] {
  try { return JSON.parse(localStorage.getItem(STYLES_KEY) || '[]'); } catch { return []; }
}

export function WordEditor({
  initial,
  fileContent,
  onSave,
  onDelete,
  onClose,
  isActive = true,
  onDirtyChange,
  tabId,
  inline = false,
}: {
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
  const untitled = lang === 'zh' ? '未命名文档' : 'Untitled Document';
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<RibbonTab>('home');

  const [findReplaceOpen, setFindReplaceOpen] = useState(false);
  const [equationOpen, setEquationOpen] = useState(false);
  const [citationOpen, setCitationOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');

  const [layoutConfig, setLayoutConfig] = useState<LayoutConfig>(DEFAULT_LAYOUT);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(initial?.projectId ?? null);
  const [literatureAware, setLiteratureAware] = useState(false);
  const [citationStyle, setCitationStyle] = useState<string>(initial?.settings?.citationStyle ?? 'apa');

  const [viewMode, setViewMode] = useState<'print' | 'web'>('print');
  const [showOutline, setShowOutline] = useState(false);
  const [showRuler, setShowRuler] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [zoom, setZoom] = useState(100);

  // Academic features state
  const [footnoteDlg, setFootnoteDlg] = useState<{ open: boolean; pos: number | null; text: string }>({ open: false, pos: null, text: '' });
  const [captionDlg, setCaptionDlg] = useState<{ open: boolean; kind: 'figure' | 'table'; pos: number | null; text: string }>({ open: false, kind: 'figure', pos: null, text: '' });
  const [crossRefOpen, setCrossRefOpen] = useState(false);
  const [stylesOpen, setStylesOpen] = useState(false);
  const [styles, setStyles] = useState<ParagraphStyle[]>(loadStyles);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<DocVersion[]>((initial?.settings as any)?.versions || []);
  const [crop, setCrop] = useState<{ open: boolean; src: string }>({ open: false, src: '' });
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>((initial?.settings as any)?.comments || []);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [spellOn, setSpellOn] = useState(true);
  const [trackOn, setTrackOn] = useState(false);
  const [commentDlgOpen, setCommentDlgOpen] = useState(false);

  const [exportBusy, setExportBusy] = useState<Record<string, boolean>>({});

  const literatureMap = useMemo(() => new Map(literature.map((l) => [l.id, l])), [literature]);
  const editorRef = useRef<any>(null);

  const {
    dirty, markDirty, saving, saveNotice,
    handleSave, handleSaveAs, showConfirm,
    confirmClose, onConfirmSave, onConfirmDiscard, onConfirmCancel,
  } = useLabDocEditor({
    initial,
    fileContent,
    docType: 'word',
    produceFile: async () => {
      const blob = await exportDocx(title, editor!.getJSON(), layoutConfig, lang, literature);
      return {
        blob,
        defaultName: defaultFileName(title, 'word'),
        filters: [{ name: 'Word', extensions: ['docx'] }],
      };
    },
    onSave: (p) => onSave({
      ...p,
      projectId: selectedProjectId ?? initial?.projectId ?? null,
      settings: {
        ...(initial?.settings || {}),
        citationStyle,
        comments,
        versions: pushVersionSnapshot(),
      },
    }),
    isActive,
    tabId,
  });

  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Underline,
      Subscript,
      Superscript,
      Color,
      Highlight.configure({ multicolor: true }),
      TextStyle,
      FontFamily,
      TaskList,
      TaskItem.configure({ nested: true }),
      TLink.configure({ openOnClick: false }),
      CharacterCount,
      Placeholder.configure({
        placeholder: lang === 'zh' ? '开始写作...' : 'Start writing...',
      }),
      TTable.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      WrappedImage.configure({
        allowBase64: true,
        resize: {
          enabled: true,
          directions: ['top', 'right', 'bottom', 'left', 'top-left', 'top-right', 'bottom-left', 'bottom-right'],
          minWidth: 50,
          minHeight: 50,
          alwaysPreserveAspectRatio: true,
        },
      }),
      Dropcursor,
      PageBreak,
      Mathematics,
      Footnote,
      Caption,
      CrossRef,
      TOC,
      CommentMark,
      TrackedInsert,
      TrackedDelete,
      TrackChanges,
      Pagination,
      CitationNode.configure({
        getLiterature: (id: number) => literatureMap.get(id),
        getCitationIndex: (id: number) => {
          const doc = editorRef.current?.getJSON();
          if (!doc) return undefined;
          const idx = getOrderedCitationIds(doc).indexOf(id);
          return idx >= 0 ? idx + 1 : undefined;
        },
      }),
    ],
    content: parseInitialContent(fileContent ?? initial?.description),
    shouldRerenderOnTransaction: true,
    onUpdate: () => {
      markDirty();
    },
    editorProps: {
      attributes: {
        class: 'word-editor-content manuscript-editor',
        spellcheck: 'true',
      },
      handlePaste: (_view, event) => {
        const dt = event.clipboardData;
        if (!dt) return false;
        const obj = readLabSpindleObject(dt);
        if (!obj) return false;

        if (obj.type === 'chart' || obj.type === 'image') {
          const payload = obj.payload as { src?: string };
          if (payload.src) {
            editor?.chain().focus().setImage({ src: payload.src }).run();
            return true;
          }
        }

        if (obj.type === 'table') {
          const payload = obj.payload as { data?: unknown[] };
          const rows = Array.isArray(payload.data) ? payload.data : [];
          if (rows.length === 0) return false;
          editor
            ?.chain()
            .focus()
            .insertContent({
              type: 'table',
              content: rows.map((row: unknown) => ({
                type: 'tableRow',
                content: (Array.isArray(row) ? row : []).map((cell: unknown) => ({
                  type: 'tableCell',
                  content: [
                    {
                      type: 'paragraph',
                      content: [{ type: 'text', text: String(cell ?? '') }],
                    },
                  ],
                })),
              })),
            })
            .run();
          return true;
        }

        return false;
      },
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 6000);
  };

  // ---------- Academic feature handlers ----------

  /** Snapshot the current document for version history (max 10, deduped). */
  const pushVersionSnapshot = (): DocVersion[] => {
    const ed = editorRef.current;
    if (!ed) return versions;
    const json = JSON.stringify(ed.getJSON());
    if (versions.length > 0 && versions[versions.length - 1].json === json) return versions;
    const next = [...versions, { ts: new Date().toISOString(), json }].slice(-10);
    setVersions(next);
    return next;
  };

  const restoreVersion = (json: string) => {
    if (!editor) return;
    try {
      editor.commands.setContent(JSON.parse(json));
      markDirty();
      showNotice(lang === 'zh' ? '已恢复历史版本' : 'Version restored');
    } catch {
      showNotice(lang === 'zh' ? '恢复失败' : 'Restore failed');
    }
  };

  // Footnotes
  const openNewFootnote = () => setFootnoteDlg({ open: true, pos: null, text: '' });
  const saveFootnote = (text: string) => {
    if (!editor) return;
    if (footnoteDlg.pos !== null) {
      const node = editor.state.doc.nodeAt(footnoteDlg.pos);
      if (node?.type.name === 'footnote') {
        const tr = editor.state.tr.setNodeMarkup(footnoteDlg.pos, undefined, { ...node.attrs, text });
        editor.view.dispatch(tr);
        markDirty();
      }
    } else {
      (editor.chain().focus() as any).insertFootnote(text).run();
    }
  };

  // Captions
  const openNewCaption = (kind: 'figure' | 'table') => setCaptionDlg({ open: true, kind, pos: null, text: '' });
  const saveCaption = (text: string) => {
    if (!editor) return;
    if (captionDlg.pos !== null) {
      const node = editor.state.doc.nodeAt(captionDlg.pos);
      if (node?.type.name === 'caption') {
        const tr = editor.state.tr.setNodeMarkup(captionDlg.pos, undefined, { ...node.attrs, text });
        editor.view.dispatch(tr);
        markDirty();
      }
    } else {
      (editor.chain().focus() as any).insertCaption(captionDlg.kind, text).run();
    }
  };

  // Cross references
  const collectCaptions = (): CaptionInfo[] => {
    if (!editor) return [];
    const out: CaptionInfo[] = [];
    const counters: Record<string, number> = {};
    editor.state.doc.descendants((node: any) => {
      if (node.type.name !== 'caption') return true;
      const kind = node.attrs.kind || 'figure';
      counters[kind] = (counters[kind] || 0) + 1;
      out.push({ uid: node.attrs.uid, kind, num: counters[kind], text: node.attrs.text || '' });
      return true;
    });
    return out;
  };
  const pickCrossRef = (c: CaptionInfo) => {
    (editor?.chain().focus() as any).insertCrossRef(c.uid, c.kind).run();
  };

  // Custom paragraph styles
  const saveCurrentStyle = (name: string) => {
    if (!editor) return;
    const attrs = editor.getAttributes('textStyle');
    const para = editor.getAttributes('paragraph');
    const style: ParagraphStyle = {
      name,
      fontFamily: attrs.fontFamily,
      fontSize: attrs.fontSize,
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      align: (para.textAlign as any) || 'left',
    };
    const next = [...styles.filter((s) => s.name !== name), style];
    setStyles(next);
    localStorage.setItem(STYLES_KEY, JSON.stringify(next));
    showNotice(lang === 'zh' ? `已保存样式“${name}”` : `Style "${name}" saved`);
  };
  const applyStyle = (s: ParagraphStyle) => {
    if (!editor) return;
    const chain = editor.chain().focus() as any;
    if (s.fontFamily) chain.setFontFamily(s.fontFamily);
    if (s.fontSize) chain.setFontSize?.(s.fontSize);
    if (s.bold && !editor.isActive('bold')) chain.toggleBold();
    if (s.italic && !editor.isActive('italic')) chain.toggleItalic();
    if (s.align) chain.setTextAlign(s.align);
    chain.run();
  };
  const deleteStyle = (name: string) => {
    const next = styles.filter((s) => s.name !== name);
    setStyles(next);
    localStorage.setItem(STYLES_KEY, JSON.stringify(next));
  };

  // Image crop + wrap
  const openCropForSelectedImage = () => {
    if (!editor || !editor.isActive('image')) {
      showNotice(lang === 'zh' ? '请先点击选择一张图片' : 'Select an image first');
      return;
    }
    const src = editor.getAttributes('image').src;
    if (src) setCrop({ open: true, src });
  };
  const applyCrop = (dataUrl: string) => {
    if (!editor) return;
    (editor.chain().focus() as any).updateAttributes('image', { src: dataUrl }).run();
    markDirty();
  };
  const setImageWrap = (wrap: 'none' | 'left' | 'right') => {
    if (!editor || !editor.isActive('image')) {
      showNotice(lang === 'zh' ? '请先点击选择一张图片' : 'Select an image first');
      return;
    }
    (editor.chain().focus() as any).updateAttributes('image', { wrap }).run();
    markDirty();
  };

  // Comments
  const openCommentDialog = () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    if (from === to) {
      showNotice(lang === 'zh' ? '请先选择要批注的文本' : 'Select text to comment on');
      return;
    }
    setCommentDlgOpen(true);
  };
  const addComment = (text: string) => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    if (from === to) return;
    const excerpt = editor.state.doc.textBetween(from, to, ' ').slice(0, 60);
    const id = Math.random().toString(36).slice(2, 10);
    editor.chain().focus().setMark('commentMark', { commentId: id }).run();
    setComments((prev) => [...prev, {
      id,
      text,
      excerpt,
      date: new Date().toISOString(),
      resolved: false,
      replies: [],
    }]);
    setActiveCommentId(id);
    setCommentsOpen(true);
    markDirty();
  };
  const jumpToComment = (id: string) => {
    if (!editor) return;
    let found: { from: number; to: number } | null = null;
    editor.state.doc.descendants((node: any, pos: number) => {
      if (found || !node.isText) return !found;
      const mark = node.marks.find((m: any) => m.type.name === 'commentMark' && m.attrs.commentId === id);
      if (mark) found = { from: pos, to: pos + node.nodeSize };
      return !found;
    });
    if (found) {
      const f = found as { from: number; to: number };
      editor.chain().focus().setTextSelection({ from: f.from, to: f.to }).scrollIntoView().run();
      setActiveCommentId(id);
    }
  };
  const resolveComment = (id: string) => {
    setComments((prev) => prev.map((c) => (c.id === id ? { ...c, resolved: !c.resolved } : c)));
    markDirty();
  };
  const deleteComment = (id: string) => {
    if (!editor) return;
    // Remove the mark everywhere
    const tr = editor.state.tr;
    tr.setMeta('tc:internal', true);
    editor.state.doc.descendants((node: any, pos: number) => {
      if (!node.isText) return true;
      const mark = node.marks.find((m: any) => m.type.name === 'commentMark' && m.attrs.commentId === id);
      if (mark) tr.removeMark(pos, pos + node.nodeSize, editor.schema.marks.commentMark);
      return true;
    });
    editor.view.dispatch(tr);
    setComments((prev) => prev.filter((c) => c.id !== id));
    markDirty();
  };
  const replyComment = (id: string, text: string) => {
    setComments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, replies: [...c.replies, { text, date: new Date().toISOString() }] } : c))
    );
    markDirty();
  };

  // Spellcheck toggle (real — browser-native squiggles)
  const toggleSpellcheck = () => {
    const next = !spellOn;
    setSpellOn(next);
    editor?.view.dom.setAttribute('spellcheck', String(next));
  };

  // Track changes toggle
  const toggleTrack = () => {
    const next = !trackOn;
    setTrackOn(next);
    (editor?.commands as any)?.setTrackChanges?.(next);
  };

  // Listen for dbl-click edit requests from footnote/caption node views
  useEffect(() => {
    const onFoot = (e: Event) => {
      const pos = (e as CustomEvent).detail?.pos;
      if (pos == null || !editorRef.current) return;
      const node = editorRef.current.state.doc.nodeAt(pos);
      if (node?.type.name === 'footnote') setFootnoteDlg({ open: true, pos, text: node.attrs.text || '' });
    };
    const onCap = (e: Event) => {
      const pos = (e as CustomEvent).detail?.pos;
      if (pos == null || !editorRef.current) return;
      const node = editorRef.current.state.doc.nodeAt(pos);
      if (node?.type.name === 'caption') setCaptionDlg({ open: true, kind: node.attrs.kind || 'figure', pos, text: node.attrs.text || '' });
    };
    window.addEventListener('word-edit-footnote', onFoot);
    window.addEventListener('word-edit-caption', onCap);
    return () => {
      window.removeEventListener('word-edit-footnote', onFoot);
      window.removeEventListener('word-edit-caption', onCap);
    };
  }, []);

  // Visual pagination: recompute page geometry whenever layout/zoom/view changes
  useEffect(() => {
    if (!editor) return;
    const mmPx = 3.7795;
    const twipToMm = (t: number) => (t / 1440) * 25.4;
    const portraitHmm = layoutConfig.pageSize === 'letter' ? 279.4 : layoutConfig.pageSize === 'legal' ? 355.6 : 297;
    const pageHmm = layoutConfig.orientation === 'landscape'
      ? (layoutConfig.pageSize === 'letter' ? 215.9 : layoutConfig.pageSize === 'legal' ? 215.9 : 210)
      : portraitHmm;
    const scale = zoom / 100;
    const padTmm = twipToMm(layoutConfig.marginTop);
    const padBmm = twipToMm(layoutConfig.marginBottom);
    const padLmm = twipToMm(layoutConfig.marginLeft);
    const padRmm = twipToMm(layoutConfig.marginRight);
    const contentHPx = Math.max(200, (pageHmm - padTmm - padBmm) * mmPx * scale);
    (editor.commands as any).setPaginationConfig({
      enabled: viewMode === 'print' && layoutConfig.columns === 1,
      contentHPx,
      gapPx: 44 * scale,
      bleedLeftPx: padLmm * mmPx * scale,
      bleedRightPx: padRmm * mmPx * scale,
    });
  }, [editor, layoutConfig, viewMode, zoom]);

  const notifySaved = (saved: string | null, filename: string) => {
    if (!saved) return;
    if (saved === filename) {
      showNotice(lang === 'zh' ? `已下载: ${filename}（保存在下载文件夹中）` : `Downloaded: ${filename} (saved to your Downloads folder)`);
    } else {
      showNotice(lang === 'zh' ? `已保存: ${saved}` : `Saved: ${saved}`);
    }
  };

  const handleExportHtml = async () => {
    if (!editor) return;
    setExportBusy((p) => ({ ...p, html: true }));
    const filename = `${safeName(title)}.html`;
    const html = exportHtml(title, editor.getJSON(), layoutConfig, literature);
    const saved = await saveFile(filename, new Blob([html], { type: 'text/html' }), [
      { name: 'HTML', extensions: ['html'] },
    ]);
    notifySaved(saved, filename);
    setExportBusy((p) => ({ ...p, html: false }));
  };

  const handleExportWord = async () => {
    if (!editor) return;
    setExportBusy((p) => ({ ...p, docx: true }));
    const filename = `${safeName(title)}.docx`;
    try {
      const blob = await exportDocx(title, editor.getJSON(), layoutConfig, lang, literature);
      const saved = await saveFile(filename, blob, [{ name: 'Word', extensions: ['docx'] }]);
      notifySaved(saved, filename);
    } catch (err) {
      console.error('DOCX export failed:', err);
      showNotice(lang === 'zh' ? 'Word 导出失败' : 'Word export failed');
    }
    setExportBusy((p) => ({ ...p, docx: false }));
  };

  const handleExportPdf = async () => {
    if (!editor || exportBusy.pdf) return;
    setExportBusy((p) => ({ ...p, pdf: true }));
    const filename = `${safeName(title)}.pdf`;
    try {
      const html = exportHtml(title, editor.getJSON(), layoutConfig, literature);
      const blob = await exportPdf(title, html);
      const saved = await saveFile(filename, blob, [{ name: 'PDF', extensions: ['pdf'] }]);
      notifySaved(saved, filename);
    } catch (err) {
      console.error('PDF export failed:', err);
      showNotice(lang === 'zh' ? 'PDF 导出失败' : 'PDF export failed');
    }
    setExportBusy((p) => ({ ...p, pdf: false }));
  };

  const handleExportMarkdown = async () => {
    if (!editor) return;
    setExportBusy((p) => ({ ...p, md: true }));
    const filename = `${safeName(title)}.md`;
    const md = exportMarkdown(editor.getJSON());
    const saved = await saveFile(filename, new Blob([md], { type: 'text/markdown' }), [
      { name: 'Markdown', extensions: ['md'] },
    ]);
    notifySaved(saved, filename);
    setExportBusy((p) => ({ ...p, md: false }));
  };

  const handlePrint = () => {
    if (!editor) return;
    const html = exportHtml(title, editor.getJSON(), layoutConfig, literature);
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const handleExportReproBundle = async () => {
    const doc: Protocol = initial ?? {
      id: 0,
      title: title.trim() || untitled,
      description: JSON.stringify(editor?.getJSON() ?? {}),
      docType: 'word',
      projectId: selectedProjectId ?? null,
      category: '',
      steps: [],
      tags: [],
      createdAt: new Date().toISOString(),
    };
    const content = await exportReproducibilityBundle(doc, protocols, literature, lang);
    const filename = `${safeName(title)}_bundle.zip`;
    const saved = await saveFile(filename, content, [{ name: 'ZIP', extensions: ['zip'] }]);
    notifySaved(saved, filename);
  };

  const handleClose = () => confirmClose(onClose);

  const handleReturnToMain = () => {
    confirmClose(() => {
      if (initial?.id) returnAndReembed(initial.id);
    });
  };

  const confirmLink = () => {
    const url = linkUrl.trim();
    if (!url || url === 'https://' || !editor) return;
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    setLinkOpen(false);
  };

  const outlineHeadings = editor
    ? editor.getJSON().content?.filter((n: any) => n.type === 'heading').map((n: any, i: number) => ({
        level: n.attrs?.level || 1,
        text: n.content?.map((c: any) => c.text).join('') || (lang === 'zh' ? '无标题' : 'Untitled'),
        id: i,
      })) || []
    : [];

  const pageClass =
    layoutConfig.pageSize === 'letter'
      ? 'manuscript-letter'
      : layoutConfig.pageSize === 'legal'
      ? 'manuscript-legal'
      : 'manuscript-a4';
  const orientClass = layoutConfig.orientation === 'landscape' ? 'manuscript-landscape' : '';
  // Effective sheet height (for the editable-area min-height CSS var)
  const sheetHeightMm = layoutConfig.orientation === 'landscape'
    ? (layoutConfig.pageSize === 'a4' ? 210 : 215.9)
    : layoutConfig.pageSize === 'letter'
    ? 279.4
    : layoutConfig.pageSize === 'legal'
    ? 355.6
    : 297;

  // Convert twips to mm (1 twip = 1/1440 inch, 1 inch = 25.4mm).
  // Margins are the space INSIDE the page sheet (Word-style), so they are
  // applied as padding on the page container — not as outer margins.
  const twipsToMm = (twips: number) => (twips * 25.4) / 1440;
  const pageMargins = {
    paddingTop: `${twipsToMm(layoutConfig.marginTop)}mm`,
    paddingBottom: `${twipsToMm(layoutConfig.marginBottom)}mm`,
    paddingLeft: `${twipsToMm(layoutConfig.marginLeft)}mm`,
    paddingRight: `${twipsToMm(layoutConfig.marginRight)}mm`,
  };

  return (
    <div className={inline ? 'flex flex-col flex-1 h-full min-h-0' : 'fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4'}>
      {!inline && <div className="absolute inset-0 bg-ink-950/60" onClick={handleClose} />}
      <div className={inline ? 'relative bg-[var(--bg-card)] flex flex-col flex-1 h-full min-h-0' : 'relative bg-[var(--bg-card)] rounded-xl shadow-2xl w-full max-w-6xl h-[94vh] flex flex-col overflow-hidden border border-[var(--border-color)]'}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-color)] shrink-0">
          <h3 className="text-lg font-semibold text-ink-900">
            {initial ? (lang === 'zh' ? '编辑文档' : 'Edit Document') : (lang === 'zh' ? '新文档 (Word)' : 'New Document (Word)')}
            {dirty && <span className="ml-2 text-[var(--warning)]">●</span>}
          </h3>
          <div className="flex items-center gap-2">
            <button onClick={handleExportWord} disabled={exportBusy.docx} className="btn-secondary text-xs py-1.5 px-2.5">
              {exportBusy.docx ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />} Word
            </button>
            <button onClick={handleExportHtml} disabled={exportBusy.html} className="btn-secondary text-xs py-1.5 px-2.5">
              {exportBusy.html ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />} HTML
            </button>
            <button onClick={handleExportPdf} disabled={exportBusy.pdf} className="btn-secondary text-xs py-1.5 px-2.5">
              {exportBusy.pdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />} PDF
            </button>
            <button onClick={handlePrint} className="btn-secondary text-xs py-1.5 px-2.5">
              <Printer className="w-3.5 h-3.5" /> {lang === 'zh' ? '打印' : 'Print'}
            </button>
            <button onClick={handleExportMarkdown} disabled={exportBusy.md} className="btn-secondary text-xs py-1.5 px-2.5">
              {exportBusy.md ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />} Markdown
            </button>
            <button onClick={() => setHistoryOpen(true)} className="btn-secondary text-xs py-1.5 px-2.5" title={lang === 'zh' ? '版本历史' : 'Version history'}>
              <History className="w-3.5 h-3.5" />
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

        {(notice || saveNotice) && (
          <div className="shrink-0 bg-emerald-50 border-b border-emerald-200 px-5 py-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-sm text-emerald-700">{notice || saveNotice}</span>
          </div>
        )}

        {/* Ribbon */}
        {editor && (
          <Ribbon
            editor={editor}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            lang={lang}
            setEquationOpen={setEquationOpen}
            setCitationOpen={setCitationOpen}
            setLinkOpen={setLinkOpen}
            setFindReplaceOpen={setFindReplaceOpen}
            setJournalOpen={setJournalOpen}
            setTemplateOpen={setTemplateOpen}
            layoutConfig={layoutConfig}
            setLayoutConfig={setLayoutConfig}
            viewMode={viewMode}
            setViewMode={setViewMode}
            showOutline={showOutline}
            setShowOutline={setShowOutline}
            showRuler={showRuler}
            setShowRuler={setShowRuler}
            showGrid={showGrid}
            setShowGrid={setShowGrid}
            zoom={zoom}
            setZoom={setZoom}
            selectedProjectId={selectedProjectId}
            setSelectedProjectId={setSelectedProjectId}
            literatureAware={literatureAware}
            setLiteratureAware={setLiteratureAware}
            citationStyle={citationStyle}
            setCitationStyle={setCitationStyle}
            setNotice={setNotice}
            onExportBundle={handleExportReproBundle}
            onGenerateReferences={() => editor?.chain().focus().generateReferences(citationStyle).run()}
            onRefreshCitations={() => editor?.chain().focus().refreshCitations(citationStyle).run()}
            academic={{
              openFootnote: openNewFootnote,
              openCaption: openNewCaption,
              openCrossRef: () => setCrossRefOpen(true),
              openStyles: () => setStylesOpen(true),
              openCrop: openCropForSelectedImage,
              setImageWrap,
              spellOn,
              toggleSpellcheck,
              trackOn,
              toggleTrack,
              openCommentDialog,
              commentsOpen,
              toggleCommentsPanel: () => setCommentsOpen((v) => !v),
              openCommentsCount: comments.filter((c) => !c.resolved).length,
            }}
          />
        )}

        {/* Editor body */}
        <div className="flex-1 overflow-y-auto min-h-0 bg-[var(--bg-page)] relative">
          {showRuler && (
            <div className="h-6 bg-ink-100 border-b border-ink-200 flex items-center px-4 text-[10px] text-ink-400">
              {lang === 'zh' ? '标尺' : 'Ruler'}
            </div>
          )}
          <div className="flex h-full">
            {showOutline && (
              <div className="w-56 border-r border-[var(--border-color)] bg-[var(--bg-card)] p-3 overflow-y-auto shrink-0">
                <p className="text-xs font-semibold text-ink-600 mb-2">{lang === 'zh' ? '导航' : 'Navigation'}</p>
                {outlineHeadings.length === 0 ? (
                  <p className="text-xs text-ink-400">{lang === 'zh' ? '无标题' : 'No headings'}</p>
                ) : (
                  <ul className="space-y-1">
                    {outlineHeadings.map((h) => (
                      <li
                        key={h.id}
                        className="text-xs text-ink-600 hover:text-spindle-600 cursor-pointer truncate"
                        style={{ paddingLeft: `${(h.level - 1) * 12}px` }}
                        onClick={() => {
                          // Best-effort scroll to heading index
                          const el = document.querySelectorAll('.word-editor-content h1, .word-editor-content h2, .word-editor-content h3')[h.id];
                          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }}
                      >
                        {h.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div
              className={`flex-1 p-2 overflow-y-auto ${viewMode === 'print' ? 'flex justify-center items-start' : ''} ${showGrid ? 'bg-grid-pattern' : ''}`}
              style={{ zoom: `${zoom}%` }}
            >
              <div
                className={`relative ${viewMode === 'print' ? `${pageClass} ${orientClass} bg-white shadow-lg` : 'w-full'} ${
                  layoutConfig.columns === 2 ? 'columns-2' : layoutConfig.columns === 3 ? 'columns-3' : ''
                }`}
                style={{
                  fontFamily: layoutConfig.fontFamily,
                  fontSize: layoutConfig.fontSize ? `${layoutConfig.fontSize}pt` : undefined,
                  lineHeight: layoutConfig.lineHeight,
                  ...pageMargins,
                  ['--page-h' as any]: `${sheetHeightMm}mm`,
                  ['--pad-t' as any]: pageMargins.paddingTop,
                  ['--pad-b' as any]: pageMargins.paddingBottom,
                }}
                onMouseDown={(e) => {
                  // Word-like behavior: clicking the page margins/padding focuses
                  // the editor at the nearest text position instead of doing nothing.
                  if (!editor) return;
                  if (e.target !== e.currentTarget) return;
                  e.preventDefault();
                  const pos = editor.view.posAtCoords({ left: e.clientX, top: e.clientY });
                  if (pos) {
                    editor.chain().focus().setTextSelection(pos.pos).run();
                  } else {
                    editor.chain().focus('end').run();
                  }
                }}
              >
                {/* Visible margin guides (like WPS/Word text boundaries) */}
                {viewMode === 'print' && (
                  <div
                    className="absolute pointer-events-none border border-dashed border-ink-300/70 rounded-[1px]"
                    style={{
                      top: pageMargins.paddingTop,
                      bottom: pageMargins.paddingBottom,
                      left: pageMargins.paddingLeft,
                      right: pageMargins.paddingRight,
                    }}
                  />
                )}
                <EditorContent editor={editor} className="word-editor-wrapper" />
              </div>
            </div>
            {commentsOpen && (
              <CommentsPanel
                lang={lang}
                comments={comments}
                activeId={activeCommentId}
                onJump={jumpToComment}
                onResolve={resolveComment}
                onDelete={deleteComment}
                onReply={replyComment}
                onClose={() => setCommentsOpen(false)}
              />
            )}
          </div>
        </div>

        {/* StatusBar */}
        {editor && (
          <StatusBar editor={editor} lang={lang} selectedProjectId={selectedProjectId} citationStyle={citationStyle} />
        )}

        {/* Footer */}
        <div className="px-4 py-2 border-t border-[var(--border-color)] flex justify-between items-center shrink-0 bg-[var(--bg-page)]">
          {initial && onDelete ? (
            <button type="button" onClick={() => onDelete(initial.id)} className="btn-danger text-xs py-2"><Trash2 className="w-4 h-4" /> {lang === 'zh' ? '删除' : 'Delete'}</button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={handleClose} className="btn-ghost text-xs py-2">{lang === 'zh' ? '取消' : 'Cancel'}</button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !dirty}
              className="btn-primary text-xs py-2"
            >
              <Save className="w-4 h-4" />
              {initial ? (lang === 'zh' ? '保存' : 'Save') : (lang === 'zh' ? '添加' : 'Add')}
            </button>
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <FindReplaceDialog open={findReplaceOpen} onClose={() => setFindReplaceOpen(false)} lang={lang} />
      <EquationDialog editor={editor} open={equationOpen} onClose={() => setEquationOpen(false)} lang={lang} />
      <CitationDialog
        editor={editor}
        open={citationOpen}
        onClose={() => setCitationOpen(false)}
        lang={lang}
        citationStyle={citationStyle}
        setCitationStyle={setCitationStyle}
      />
      <TemplateDialog editor={editor} open={templateOpen} onClose={() => setTemplateOpen(false)} lang={lang} />
      <JournalPresetDialog editor={editor} open={journalOpen} onClose={() => setJournalOpen(false)} lang={lang} setLayoutConfig={setLayoutConfig} />

      {/* Link dialog */}
      {linkOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setLinkOpen(false)} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-sm p-5 border border-[var(--border-color)]">
            <h4 className="font-semibold text-ink-900 mb-3">{lang === 'zh' ? '插入链接' : 'Insert Link'}</h4>
            <label className="label">URL</label>
            <input autoFocus className="input mb-4" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && confirmLink()} />
            <div className="flex justify-end gap-2">
              {editor?.isActive('link') && (
                <button type="button" onClick={() => { editor.chain().focus().unsetLink().run(); setLinkOpen(false); }} className="btn-danger text-xs mr-auto">
                  {lang === 'zh' ? '移除链接' : 'Remove Link'}
                </button>
              )}
              <button type="button" onClick={() => setLinkOpen(false)} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
              <button type="button" onClick={confirmLink} className="btn-primary text-xs">{lang === 'zh' ? '插入' : 'Insert'}</button>
            </div>
          </div>
        </div>
      )}

      <DirtyConfirmDialog
        open={showConfirm}
        lang={lang}
        onSave={onConfirmSave}
        onDiscard={onConfirmDiscard}
        onCancel={onConfirmCancel}
      />

      {/* Academic dialogs */}
      <FootnoteDialog
        open={footnoteDlg.open}
        initial={footnoteDlg.text}
        onClose={() => setFootnoteDlg((d) => ({ ...d, open: false }))}
        onSave={saveFootnote}
        lang={lang}
      />
      <CaptionDialog
        open={captionDlg.open}
        kind={captionDlg.kind}
        initial={captionDlg.text}
        onClose={() => setCaptionDlg((d) => ({ ...d, open: false }))}
        onSave={saveCaption}
        lang={lang}
      />
      <CrossRefDialog
        open={crossRefOpen}
        captions={collectCaptions()}
        onClose={() => setCrossRefOpen(false)}
        onPick={pickCrossRef}
        lang={lang}
      />
      <StylesDialog
        open={stylesOpen}
        onClose={() => setStylesOpen(false)}
        lang={lang}
        styles={styles}
        onSaveCurrent={saveCurrentStyle}
        onApply={applyStyle}
        onDelete={deleteStyle}
      />
      <HistoryDialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        lang={lang}
        versions={versions}
        onRestore={restoreVersion}
      />
      <CropDialog
        open={crop.open}
        src={crop.src}
        onClose={() => setCrop({ open: false, src: '' })}
        onApply={applyCrop}
        lang={lang}
      />
      {commentDlgOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setCommentDlgOpen(false)} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-md p-5 border border-[var(--border-color)]">
            <h4 className="font-semibold text-ink-900 mb-3">{lang === 'zh' ? '新建批注' : 'New Comment'}</h4>
            <textarea
              id="comment-text"
              autoFocus
              rows={3}
              className="textarea mb-4"
              placeholder={lang === 'zh' ? '批注内容…' : 'Comment…'}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setCommentDlgOpen(false)} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
              <button
                onClick={() => {
                  const el = document.getElementById('comment-text') as HTMLTextAreaElement | null;
                  const text = el?.value.trim();
                  if (text) addComment(text);
                  setCommentDlgOpen(false);
                }}
                className="btn-primary text-xs"
              >
                {lang === 'zh' ? '添加' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
