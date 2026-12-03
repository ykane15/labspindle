import { useState, useRef, useEffect, useCallback } from 'react';
import { useStore } from '@/stores';
import type { Protocol } from '@/types';
import { uid } from '@/lib/utils';
import { renderMarkdown, exportProtocolAsHtml, exportProtocolAsMarkdown } from '@/lib/markdown';
import { saveFile } from '@/lib/tauri';
import { useLabDocEditor } from '@/lib/useLabDocEditor';
import { defaultFileName, OFFICE_FORMATS } from '@/lib/fileFormats';
import { DirtyConfirmDialog } from '@/components/DirtyConfirmDialog';
import { SaveAsSplitButton } from '@/components/boxoffice/SaveAsMenu';
import { DetachedWindowButton } from '@/components/DetachedWindowButton';
import { returnAndReembed } from '@/lib/detachedWindow';
import { AIAssistPanel } from '@/components/ai/AIAssistPanel';
import { getActiveAIProvider } from '@/lib/ai/storage';
import {
  Plus, X, Trash2, FlaskConical, Eye, EyeOff, FileDown, Printer,
  Bold, Italic, Heading, List, ListOrdered, Table, Code, Strikethrough,
  Underline, Link, Quote, Minus, Superscript, Subscript, FolderOpen,
  FileText, CheckCircle2, Image, AlignLeft, AlignCenter, AlignRight, Loader2,
  Save, Brain,
} from 'lucide-react';
import { Document, Paragraph, Packer, HeadingLevel, AlignmentType } from 'docx';

export function Protocols() {
  const protocols = useStore((s) => s.protocols);
  const addProtocol = useStore((s) => s.addProtocol);
  const updateProtocol = useStore((s) => s.updateProtocol);
  const deleteProtocol = useStore((s) => s.deleteProtocol);
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Protocol | null>(null);
  const [search, setSearch] = useState('');

  const filtered = protocols.filter((p) =>
    p.title.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase()) ||
    p.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fade-in">
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h2 className="section-title">
            {lang === 'zh' ? '实验协议' : 'Protocols'}
          </h2>
          <p className="section-subtitle">
            {lang === 'zh' ? '编写、导入和导出实验方案 (Markdown)' : 'Write, import & export experimental protocols (Markdown)'}
          </p>
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary shrink-0">
          <Plus className="w-4 h-4" />
          {lang === 'zh' ? '新协议' : 'New Protocol'}
        </button>
      </div>

      <div className="mb-4">
        <input
          className="input max-w-md"
          placeholder={lang === 'zh' ? '搜索协议...' : 'Search protocols...'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <FlaskConical className="w-6 h-6" />
          </div>
          <p className="text-base font-semibold text-[var(--text-primary)] mb-1">
            {lang === 'zh' ? '暂无协议' : 'No protocols yet'}
          </p>
          <p className="text-sm text-[var(--text-secondary)] mb-4">
            {lang === 'zh' ? '创建你的第一个实验协议，或使用 Markdown 导入。' : 'Create your first protocol, or import one from Markdown.'}
          </p>
          <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary">
            <Plus className="w-4 h-4" />
            {lang === 'zh' ? '新协议' : 'New Protocol'}
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((p) => {
            const done = p.steps.filter((s) => s.done).length;
            return (
              <div
                key={p.id}
                onClick={() => { setEditing(p); setShowForm(true); }}
                className="card card-hover p-5 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h4 className="font-semibold text-[var(--text-primary)]">{p.title}</h4>
                  {p.category && <span className="badge bg-[var(--bg-elevated)] text-[var(--text-secondary)] text-[10px]">{p.category}</span>}
                </div>
                <p className="text-sm text-[var(--text-secondary)] line-clamp-2 mb-3">{p.description.replace(/[#*_`]/g, '').slice(0, 120)}</p>
                <div className="flex items-center gap-2">
                  <div className="progress-bar flex-1">
                    <div className="progress-bar-fill" style={{ width: `${p.steps.length > 0 ? (done / p.steps.length) * 100 : 0}%` }} />
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">{done}/{p.steps.length}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <ProtocolForm
          initial={editing}
          onSave={(p) => {
            if (editing) updateProtocol(editing.id, p);
            else addProtocol(p as any);
            setShowForm(false);
            setEditing(null);
          }}
          onDelete={editing ? (id) => { deleteProtocol(id); setShowForm(false); setEditing(null); } : undefined}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      )}
    </div>
  );
}

export function ProtocolForm({ initial, fileContent, onSave, onDelete, onClose, isActive = true, onDirtyChange, tabId, inline = false }: {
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
  const lang = settings.language;

  const [f, setF] = useState<Protocol>(
    initial
      ? { ...initial, description: fileContent ?? initial.description }
      : { id: 0, title: '', description: fileContent ?? '', steps: [], category: '', tags: [], projectId: null, docType: 'markdown', createdAt: '' }
  );
  const [showPreview, setShowPreview] = useState(true);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [showAIPanel, setShowAIPanel] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgFileRef = useRef<HTMLInputElement>(null);

  // Selection snapshot — opening a dialog blurs the textarea, so the live
  // selection must be captured BEFORE any modal opens (window.prompt is
  // unsupported in the Tauri WebView, hence the inline dialogs below).
  const selRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });

  // Inline insert dialogs (replace window.prompt, which Tauri cannot show)
  const [linkDlg, setLinkDlg] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkText, setLinkText] = useState('');
  const [imgDlg, setImgDlg] = useState(false);
  const [imgUrl, setImgUrl] = useState('https://');
  const [imgAlt, setImgAlt] = useState('');
  const [mathDlg, setMathDlg] = useState(false);
  const [mathEq, setMathEq] = useState('E = mc^2');

  // Resizable editor/preview split
  const [editorPct, setEditorPct] = useState(50);
  const splitRef = useRef<HTMLDivElement>(null);
  const [isMd, setIsMd] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768);
  const [pdfBusy, setPdfBusy] = useState(false);

  const produceFile = useCallback(async (variant?: string) => {
    const md = exportProtocolAsMarkdown(f.title, f.description, f.steps, f.category);
    const base = f.title || (lang === 'zh' ? '未命名' : 'Untitled');
    if (variant === 'txt') {
      return {
        blob: new Blob([md], { type: 'text/plain' }),
        defaultName: defaultFileName(base, 'markdown').replace(/\.md$/i, '.txt'),
        filters: [{ name: 'Plain Text', extensions: ['txt'] }],
      };
    }
    return {
      blob: new Blob([md], { type: OFFICE_FORMATS.markdown.mimeType }),
      defaultName: defaultFileName(base, 'markdown'),
      filters: [
        { name: OFFICE_FORMATS.markdown.label, extensions: ['md', 'markdown'] },
        { name: 'Plain Text', extensions: ['txt'] },
      ],
    };
  }, [f.title, f.description, f.steps, f.category, lang]);

  const {
    dirty, markDirty, saving, saveNotice,
    handleSave, handleSaveAs, showConfirm,
    confirmClose, onConfirmSave, onConfirmDiscard, onConfirmCancel,
  } = useLabDocEditor({
    initial,
    fileContent,
    docType: 'markdown',
    produceFile,
    onSave: (p) => onSave({ ...p, title: f.title, category: f.category, steps: f.steps, projectId: f.projectId ?? null }),
    isActive,
    tabId,
  });

  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);

  const setFDirty = (patch: Partial<Protocol>) => {
    setF((prev) => ({ ...prev, ...patch }));
    markDirty();
  };

  useEffect(() => {
    const onResize = () => setIsMd(window.innerWidth >= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const captureSelection = () => {
    const el = document.getElementById('protocol-md') as HTMLTextAreaElement | null;
    if (el) selRef.current = { start: el.selectionStart, end: el.selectionEnd };
  };

  /** Insert a snippet at the selection captured before a dialog opened. */
  const insertAtSavedSelection = (snippet: string) => {
    const { start, end } = selRef.current;
    const text = f.description;
    const newText = text.slice(0, start) + snippet + text.slice(end);
    setFDirty({ description: newText });
    setTimeout(() => {
      const el = document.getElementById('protocol-md') as HTMLTextAreaElement | null;
      if (el) {
        el.focus();
        el.setSelectionRange(start + snippet.length, start + snippet.length);
      }
    }, 0);
  };

  const startSplitDrag = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const container = splitRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const onMove = (ev: MouseEvent) => {
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setEditorPct(Math.min(75, Math.max(25, pct)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, []);

  const addStep = () => setFDirty({ steps: [...f.steps, { id: uid(), text: '', done: false }] });
  const setStep = (id: number, text: string) => setFDirty({ steps: f.steps.map((x) => x.id === id ? { ...x, text } : x) });
  const toggleStep = (id: number) => setFDirty({ steps: f.steps.map((x) => x.id === id ? { ...x, done: !x.done } : x) });

  const insertMd = (before: string, after: string = '') => {
    const el = document.getElementById('protocol-md') as HTMLTextAreaElement;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const text = f.description;
    const selected = text.slice(start, end);
    const newText = text.slice(0, start) + before + (selected || '') + after + text.slice(end);
    setFDirty({ description: newText });
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + (selected || '').length);
    }, 0);
  };

  // --- Link dialog ---
  const openLinkDialog = () => {
    captureSelection();
    const { start, end } = selRef.current;
    setLinkText(f.description.slice(start, end));
    setLinkUrl('https://');
    setLinkDlg(true);
  };

  const confirmLink = () => {
    const url = linkUrl.trim();
    if (!url || url === 'https://') return;
    const text = linkText.trim() || (lang === 'zh' ? '链接文字' : 'link text');
    insertAtSavedSelection(`[${text}](${url})`);
    setLinkDlg(false);
  };

  // --- Image dialog (local upload OR remote URL) ---
  const openImageDialog = () => {
    captureSelection();
    setImgUrl('https://');
    setImgAlt('');
    setImgDlg(true);
  };

  const insertImageUrl = () => {
    const url = imgUrl.trim();
    if (!url || url === 'https://') return;
    insertAtSavedSelection(`![${imgAlt.trim() || 'image'}](${url})`);
    setImgDlg(false);
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl.startsWith('data:image/')) {
        insertAtSavedSelection(`![${imgAlt.trim() || file.name.replace(/\.[^.]+$/, '') || 'image'}](${dataUrl})`);
        setImgDlg(false);
      }
    };
    reader.readAsDataURL(file);
    if (imgFileRef.current) imgFileRef.current.value = '';
  };

  // --- Math dialog ---
  const openMathDialog = () => {
    captureSelection();
    setMathEq('E = mc^2');
    setMathDlg(true);
  };

  const confirmMath = () => {
    const eq = mathEq.trim();
    if (!eq) return;
    insertAtSavedSelection(`$$\n${eq}\n$$`);
    setMathDlg(false);
  };

  const insertAlign = (align: 'left' | 'center' | 'right') => {
    const el = document.getElementById('protocol-md') as HTMLTextAreaElement;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const text = f.description;
    const selected = text.slice(start, end) || (lang === 'zh' ? '对齐文字' : 'aligned text');
    const openTag = `<p align="${align}">`;
    const html = `${openTag}${selected}</p>`;
    const newText = text.slice(0, start) + html + text.slice(end);
    setFDirty({ description: newText });
    // Select ONLY the inner text so the user's next keystroke replaces the
    // placeholder (or edits the wrapped selection) instead of leaving junk.
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + openTag.length, start + openTag.length + selected.length);
    }, 0);
  };

  const [showTableEditor, setShowTableEditor] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [tableCells, setTableCells] = useState<string[][]>([]);

  const openTableEditor = () => {
    captureSelection();
    setTableRows(3);
    setTableCols(3);
    setTableCells([
      ['Header 1', 'Header 2', 'Header 3'],
      ['', '', ''],
      ['', '', ''],
    ]);
    setShowTableEditor(true);
  };

  const updateTableCell = (r: number, c: number, val: string) => {
    setTableCells((prev) => {
      const next = prev.map((row) => [...row]);
      next[r][c] = val;
      return next;
    });
  };

  const addTableRow = () => {
    setTableCells((prev) => [...prev, Array(tableCols).fill('')]);
    setTableRows((n) => n + 1);
  };

  const removeTableRow = () => {
    if (tableRows <= 2) return;
    setTableCells((prev) => prev.slice(0, -1));
    setTableRows((n) => n - 1);
  };

  const addTableCol = () => {
    setTableCells((prev) => prev.map((row) => [...row, '']));
    setTableCols((n) => n + 1);
  };

  const removeTableCol = () => {
    if (tableCols <= 2) return;
    setTableCells((prev) => prev.map((row) => row.slice(0, -1)));
    setTableCols((n) => n - 1);
  };

  const insertTableFromEditor = () => {
    if (tableCells.length === 0) return;
    const rows = tableCells.map((row) => '| ' + row.join(' | ') + ' |').join('\n');
    const sep = '| ' + Array(tableCols).fill('------').join(' | ') + ' |';
    const md = '\n' + rows.split('\n')[0] + '\n' + sep + '\n' + rows.split('\n').slice(1).join('\n') + '\n';
    insertAtSavedSelection(md);
    setShowTableEditor(false);
  };

  const showExportNotice = (msg: string) => {
    setExportNotice(msg);
    setTimeout(() => setExportNotice(null), 6000);
  };

  /** Report the result of saveFile(): an absolute path (Tauri) or a
   *  plain filename (browser download). null = user cancelled. */
  const notifySaved = (saved: string | null, filename: string) => {
    if (!saved) return;
    if (saved === filename) {
      showExportNotice(lang === 'zh'
        ? `已下载: ${filename}（保存在下载文件夹中）`
        : `Downloaded: ${filename} (saved to your Downloads folder)`);
    } else {
      showExportNotice(lang === 'zh' ? `已保存: ${saved}` : `Saved: ${saved}`);
    }
  };

  const safeName = (base: string) =>
    base.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 50) || 'protocol';

  const displayTitle = initial?.title || f.title || (lang === 'zh' ? '（无标题）' : '(Untitled)');

  const handleReturnToMain = () => {
    confirmClose(() => {
      onSave({
        title: f.title,
        description: f.description,
        steps: f.steps,
        category: f.category,
        tags: f.tags,
        projectId: f.projectId ?? null,
        docType: 'markdown',
      });
      if (initial?.id) returnAndReembed(initial.id);
    });
  };

  const handleClose = () => confirmClose(onClose);

  const handleExportHtml = async () => {
    const html = exportProtocolAsHtml(displayTitle, f.description, f.steps, f.category);
    const filename = `${safeName(displayTitle)}.html`;
    const saved = await saveFile(filename, new Blob([html], { type: 'text/html' }),
      [{ name: 'HTML', extensions: ['html'] }]);
    notifySaved(saved, filename);
  };

  const handleExportMarkdown = async () => {
    const md = exportProtocolAsMarkdown(displayTitle, f.description, f.steps, f.category);
    const filename = `${safeName(displayTitle)}.md`;
    const saved = await saveFile(filename, new Blob([md], { type: 'text/markdown' }),
      [{ name: 'Markdown', extensions: ['md'] }]);
    notifySaved(saved, filename);
  };

  const handleExportWord = async () => {
    const title = displayTitle || (lang === 'zh' ? '实验协议' : 'Protocol');
    const lines = f.description.split('\n');
    const children: any[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        children.push(new Paragraph({ spacing: { after: 100 } }));
        continue;
      }
      if (trimmed.startsWith('### ')) {
        children.push(new Paragraph({ text: trimmed.slice(4), heading: HeadingLevel.HEADING_3, spacing: { before: 200, after: 100 } }));
      } else if (trimmed.startsWith('## ')) {
        children.push(new Paragraph({ text: trimmed.slice(3), heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
      } else if (trimmed.startsWith('# ')) {
        children.push(new Paragraph({ text: trimmed.slice(2), heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 100 } }));
      } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        children.push(new Paragraph({ text: trimmed.slice(2), bullet: { level: 0 }, spacing: { after: 60 } }));
      } else if (/^\d+\.\s/.test(trimmed)) {
        children.push(new Paragraph({ text: trimmed.replace(/^\d+\.\s/, ''), numbering: { reference: 'steps', level: 0 }, spacing: { after: 60 } }));
      } else {
        children.push(new Paragraph({ text: trimmed, spacing: { after: 100 } }));
      }
    }

    if (f.steps.length > 0) {
      children.push(new Paragraph({ spacing: { before: 200 } }));
      children.push(new Paragraph({ text: lang === 'zh' ? '步骤清单' : 'Step Checklist', heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
      for (const s of f.steps) {
        children.push(new Paragraph({ text: `${s.done ? '☑' : '☐'} ${s.text}`, spacing: { after: 60 } }));
      }
    }

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({ text: title, heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, spacing: { after: 200 } }),
          ...(f.category ? [new Paragraph({ text: `${lang === 'zh' ? '类别' : 'Category'}: ${f.category}`, spacing: { after: 200 } })] : []),
          ...children,
        ],
      }],
    });

    const blob = await Packer.toBlob(doc);
    const filename = `${safeName(title)}.docx`;
    const saved = await saveFile(filename, blob,
      [{ name: 'Word', extensions: ['docx'] }]);
    notifySaved(saved, filename);
  };

  /**
   * Generate a real PDF file from the protocol. Renders the exported HTML
   * into an off-screen element, rasterizes it with html2canvas and packs it
   * into an A4 PDF with jsPDF (via html2pdf.js), then saves it through the
   * native save dialog in Tauri (or a browser download otherwise).
   */
  const handleExportPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    const filename = `${safeName(displayTitle || (lang === 'zh' ? '实验协议' : 'Protocol'))}.pdf`;
    let container: HTMLDivElement | null = null;
    try {
      const full = exportProtocolAsHtml(displayTitle, f.description, f.steps, f.category);
      const bodyHtml = full.match(/<body>([\s\S]*)<\/body>/)?.[1] || full;
      const styleCss = (full.match(/<style>([\s\S]*?)<\/style>/)?.[1] || '')
        .replace(/body\s*\{/g, '.pdf-root {');

      container = document.createElement('div');
      container.className = 'pdf-root';
      container.style.cssText =
        'position:fixed;left:-10000px;top:0;width:794px;background:#ffffff;' +
        'padding:48px;font-family:Georgia,serif;color:#1e293b;line-height:1.7;';
      const styleEl = document.createElement('style');
      styleEl.textContent = styleCss;
      container.appendChild(styleEl);
      const content = document.createElement('div');
      content.innerHTML = bodyHtml;
      container.appendChild(content);
      document.body.appendChild(container);

      const html2pdf = (await import('html2pdf.js')).default;
      const blob: Blob = await html2pdf()
        .set({
          margin: 10,
          filename,
          image: { type: 'jpeg', quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        })
        .from(container)
        .outputPdf('blob');

      const saved = await saveFile(filename, blob, [{ name: 'PDF', extensions: ['pdf'] }]);
      notifySaved(saved, filename);
    } catch (err) {
      console.error('PDF export failed:', err);
      showExportNotice(lang === 'zh' ? 'PDF 导出失败' : 'PDF export failed');
    } finally {
      if (container && container.parentNode) container.parentNode.removeChild(container);
      setPdfBusy(false);
    }
  };

  const handleOpenFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (file.name.endsWith('.html') || file.name.endsWith('.htm')) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(text, 'text/html');
        const title = doc.querySelector('h1')?.textContent || file.name.replace(/\.html?$/i, '');
        let body = doc.body.innerHTML;
        body = body.replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n');
        body = body.replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n');
        body = body.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n');
        body = body.replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n');
        body = body.replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**');
        body = body.replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*');
        body = body.replace(/<br\s*\/?>/gi, '\n');
        body = body.replace(/<[^>]+>/g, '');
        body = body.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
        setFDirty({ title, description: body.trim() });
      } else {
        const title = file.name.replace(/\.(md|txt)$/i, '');
        setFDirty({ title: f.title || title, description: text });
      }
      showExportNotice(lang === 'zh' ? `已导入: ${file.name}` : `Imported: ${file.name}`);
    } catch {
      alert(lang === 'zh' ? '文件读取失败' : 'Failed to read file');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className={inline ? 'flex flex-col flex-1 h-full min-h-0' : 'fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4'}>
      {!inline && <div className="absolute inset-0 bg-ink-950/60" onClick={handleClose} />}
      <div className={inline ? 'relative bg-[var(--bg-card)] flex flex-col flex-1 h-full min-h-0' : 'relative bg-[var(--bg-card)] rounded-xl shadow-2xl w-full max-w-7xl h-[92vh] flex flex-col overflow-hidden border border-[var(--border-color)]'}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-color)] shrink-0">
          <h3 className="text-lg font-semibold text-ink-900">
            {initial ? (lang === 'zh' ? '编辑协议' : 'Edit Protocol') : (lang === 'zh' ? '新协议' : 'New Protocol')}
            {dirty && <span className="ml-2 text-[var(--warning)]">●</span>}
          </h3>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <input ref={fileInputRef} type="file" accept=".md,.txt,.html,.htm" className="hidden" onChange={handleOpenFile} />
            <button onClick={() => fileInputRef.current?.click()} className="btn-secondary text-xs py-1.5 px-2.5">
              <FolderOpen className="w-3.5 h-3.5" /> {lang === 'zh' ? '打开' : 'Open'}
            </button>
            <button onClick={handleExportHtml} className="btn-secondary text-xs py-1.5 px-2.5">
              <FileDown className="w-3.5 h-3.5" /> HTML
            </button>
            <button onClick={handleExportMarkdown} className="btn-secondary text-xs py-1.5 px-2.5">
              <FileText className="w-3.5 h-3.5" /> MD
            </button>
            <button onClick={handleExportWord} className="btn-secondary text-xs py-1.5 px-2.5">
              <FileDown className="w-3.5 h-3.5" /> Word
            </button>
            <button onClick={handleExportPdf} disabled={pdfBusy} className="btn-secondary text-xs py-1.5 px-2.5">
              {pdfBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
              {pdfBusy ? (lang === 'zh' ? '生成中...' : 'Generating...') : 'PDF'}
            </button>
            <button onClick={() => setShowPreview(!showPreview)} className="btn-ghost text-xs py-1.5 px-2.5">
              {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPreview ? (lang === 'zh' ? '隐藏预览' : 'Hide Preview') : (lang === 'zh' ? '显示预览' : 'Show Preview')}
            </button>
            <SaveAsSplitButton
              lang={lang}
              disabled={saving}
              onSaveAs={(variant) => handleSaveAs(variant)}
              options={[
                { id: 'md', label: 'Markdown', ext: 'md' },
                { id: 'txt', label: lang === 'zh' ? '纯文本' : 'Plain Text', ext: 'txt' },
              ]}
              currentId="md"
            />
            <button onClick={handleSave} disabled={saving || !dirty} className="btn-primary text-xs py-1.5 px-2.5">
              <Save className="w-3.5 h-3.5" /> {lang === 'zh' ? '保存' : 'Save'}
            </button>
            <DetachedWindowButton docId={initial?.id} filePath={initial?.filePath} onPoppedOut={handleClose} onReturnToMain={handleReturnToMain} inline={inline} />
            <button onClick={handleClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 transition-colors"><X className="w-5 h-5" /></button>
          </div>
        </div>

        {exportNotice && (
          <div className="shrink-0 bg-[var(--success-soft)] border-b border-[var(--success)] px-5 py-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--success)]" />
            <span className="text-sm text-[var(--success)]">{exportNotice}</span>
          </div>
        )}

        {saveNotice && (
          <div className="shrink-0 bg-[var(--success-soft)] border-b border-[var(--success)] px-5 py-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--success)]" />
            <span className="text-sm text-[var(--success)]">{saveNotice}</span>
          </div>
        )}

        <div ref={splitRef} className="flex-1 overflow-hidden flex flex-col md:flex-row">
          <div
            className="flex flex-col min-w-0"
            style={showPreview && isMd ? { width: `${editorPct}%`, flexShrink: 0 } : { flex: 1 }}
          >
            <div className="px-4 py-3 space-y-3 overflow-y-auto">
              <div>
                <label className="label">{lang === 'zh' ? '标题' : 'Title'}</label>
                <input
                  className="input"
                  value={f.title}
                  onChange={(e) => setFDirty({ title: e.target.value })}
                  placeholder={lang === 'zh' ? '例如：实验笔记' : 'e.g. Experiment notes'}
                />
              </div>

              <div>
                <label className="label">{lang === 'zh' ? '类别' : 'Category'}</label>
                <input className="input" value={f.category} onChange={(e) => setFDirty({ category: e.target.value })} placeholder={lang === 'zh' ? '例如：分子生物学' : 'e.g. Molecular Biology'} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label">{lang === 'zh' ? '步骤清单' : 'Step Checklist'}</label>
                  <button type="button" onClick={addStep} className="text-xs text-[var(--primary)] hover:underline font-medium">+ {lang === 'zh' ? '添加步骤' : 'Add Step'}</button>
                </div>
                <div className="space-y-1.5">
                  {f.steps.map((x, i) => (
                    <div key={x.id} className="flex gap-2 items-center">
                      <span className="text-xs text-ink-400 w-6 shrink-0 text-right">{i + 1}.</span>
                      <input type="checkbox" checked={x.done} onChange={() => toggleStep(x.id)} className="w-4 h-4 accent-[var(--primary)] shrink-0" />
                      <input className="input text-sm" value={x.text} onChange={(e) => setStep(x.id, e.target.value)} placeholder={lang === 'zh' ? '步骤描述...' : 'Step description...'} />
                      <button type="button" onClick={() => setFDirty({ steps: f.steps.filter((y) => y.id !== x.id) })} className="text-[var(--text-muted)] hover:text-[var(--danger)] shrink-0 transition-colors"><X className="w-4 h-4" /></button>
                    </div>
                  ))}
                  {f.steps.length === 0 && (
                    <p className="text-xs text-ink-400 italic">{lang === 'zh' ? '暂无步骤，点击上方按钮添加' : 'No steps yet. Click above to add.'}</p>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="label">{lang === 'zh' ? '详细描述 (支持 Markdown)' : 'Description (Markdown supported)'}</label>
                  <div className="flex items-center gap-0.5 flex-wrap">
                    <ToolbarBtn icon={<Bold className="w-3.5 h-3.5" />} onClick={() => insertMd('**', '**')} title="Bold" />
                    <ToolbarBtn icon={<Italic className="w-3.5 h-3.5" />} onClick={() => insertMd('*', '*')} title="Italic" />
                    <ToolbarBtn icon={<Strikethrough className="w-3.5 h-3.5" />} onClick={() => insertMd('~~', '~~')} title="Strikethrough" />
                    <ToolbarBtn icon={<Underline className="w-3.5 h-3.5" />} onClick={() => insertMd('__', '__')} title="Underline" />
                    <ToolbarBtn icon={<Superscript className="w-3.5 h-3.5" />} onClick={() => insertMd('^{', '}')} title="Superscript" />
                    <ToolbarBtn icon={<Subscript className="w-3.5 h-3.5" />} onClick={() => insertMd('_{', '}')} title="Subscript" />
                    <div className="w-px h-4 bg-ink-200 mx-0.5" />
                    <ToolbarBtn icon={<Heading className="w-3.5 h-3.5" />} onClick={() => insertMd('## ', '')} title="Heading" />
                    <ToolbarBtn icon={<List className="w-3.5 h-3.5" />} onClick={() => insertMd('- ', '')} title="Bullet List" />
                    <ToolbarBtn icon={<ListOrdered className="w-3.5 h-3.5" />} onClick={() => insertMd('1. ', '')} title="Numbered List" />
                    <ToolbarBtn icon={<Quote className="w-3.5 h-3.5" />} onClick={() => insertMd('> ', '')} title="Blockquote" />
                    <ToolbarBtn icon={<Minus className="w-3.5 h-3.5" />} onClick={() => insertMd('\n---\n', '')} title="Horizontal Rule" />
                    <div className="w-px h-4 bg-ink-200 mx-0.5" />
                    <ToolbarBtn icon={<Link className="w-3.5 h-3.5" />} onClick={openLinkDialog} title="Link" />
                    <ToolbarBtn icon={<Image className="w-3.5 h-3.5" />} onClick={openImageDialog} title="Image" />
                    <ToolbarBtn icon={<Table className="w-3.5 h-3.5" />} onClick={openTableEditor} title="Table" />
                    <ToolbarBtn icon={<Code className="w-3.5 h-3.5" />} onClick={() => insertMd('```\n', '\n```')} title="Code Block" />
                    <div className="w-px h-4 bg-ink-200 mx-0.5" />
                    <ToolbarBtn icon={<AlignLeft className="w-3.5 h-3.5" />} onClick={() => insertAlign('left')} title="Align Left" />
                    <ToolbarBtn icon={<AlignCenter className="w-3.5 h-3.5" />} onClick={() => insertAlign('center')} title="Align Center" />
                    <ToolbarBtn icon={<AlignRight className="w-3.5 h-3.5" />} onClick={() => insertAlign('right')} title="Align Right" />
                    <button type="button" onClick={openMathDialog} className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] transition-colors text-[10px] font-bold" title="LaTeX Math">TeX</button>
                    {getActiveAIProvider() && (
                      <button
                        type="button"
                        onClick={() => {
                          const prompt = lang === 'zh'
                            ? `请审阅并改进以下实验方案：\n\n${f.description}`
                            : `Please review and improve the following protocol:\n\n${f.description}`;
                          setAiPrompt(prompt);
                          setShowAIPanel(true);
                        }}
                        className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] transition-colors"
                        title={lang === 'zh' ? 'AI 助手' : 'AI Assist'}
                      >
                        <Brain className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  id="protocol-md"
                  className="textarea w-full font-mono text-[13px] leading-relaxed"
                  style={{ minHeight: '520px', resize: 'vertical' }}
                  value={f.description}
                  onChange={(e) => setFDirty({ description: e.target.value })}
                  placeholder={lang === 'zh'
                    ? '输入 Markdown 格式的实验方案...\n\n## 试剂\n- Buffer A: 10 mM\n- Enzyme X: 2 μL\n\n## 步骤\n1. 准备样品\n2. 加入试剂\n\n| 试剂 | 体积 | 浓度 |\n|------|------|------|\n| Buffer | 50 μL | 1x |\n| Enzyme | 2 μL | 10 U/μL |'
                    : 'Enter protocol in Markdown...\n\n## Reagents\n- Buffer A: 10 mM\n- Enzyme X: 2 μL\n\n## Steps\n1. Prepare sample\n2. Add reagents\n\n| Reagent | Volume | Concentration |\n|---------|--------|---------------|\n| Buffer | 50 μL | 1x |\n| Enzyme | 2 μL | 10 U/μL |'}
                />
              </div>

            </div>

            <div className="px-4 py-3 border-t border-[var(--border-color)] flex justify-between items-center shrink-0 bg-[var(--bg-page)]">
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

          {showPreview && isMd && (
            <div
              onMouseDown={startSplitDrag}
              className="w-[6px] cursor-col-resize bg-[var(--border-color)] hover:bg-[var(--primary)] active:bg-[var(--primary-hover)] transition-colors shrink-0"
              title={lang === 'zh' ? '拖动调整编辑器/预览宽度' : 'Drag to resize editor/preview'}
            />
          )}

          {showPreview && (
            <div
              className="hidden md:block bg-[var(--bg-page)] overflow-y-auto p-5 border-l border-[var(--border-color)]"
              style={isMd ? { width: `calc(${100 - editorPct}% - 6px)`, flexShrink: 0 } : undefined}
            >
              <div className="max-w-none prose-protocol">
                <h1 className="text-xl font-bold text-ink-900 mb-1">{displayTitle || (lang === 'zh' ? '（无标题）' : '(Untitled)')}</h1>
                {f.category && <p className="text-sm text-ink-500 mb-4">{lang === 'zh' ? '类别' : 'Category'}: {f.category}</p>}
                <div dangerouslySetInnerHTML={{ __html: renderMarkdown(f.description) }} />
                {f.steps.length > 0 && (
                  <>
                    <h2 className="text-lg font-bold text-ink-900 mt-6 mb-3">{lang === 'zh' ? '步骤清单' : 'Step Checklist'}</h2>
                    <ol className="space-y-1.5 list-decimal list-inside">
                      {f.steps.map((s) => (
                        <li key={s.id} className={`text-sm ${s.done ? 'line-through text-ink-400' : 'text-ink-700'}`}>{s.text}</li>
                      ))}
                    </ol>
                  </>
                )}
              </div>
            </div>
          )}

          {showAIPanel && (
            <AIAssistPanel
              lang={lang}
              prompt={aiPrompt}
              onClose={() => setShowAIPanel(false)}
            />
          )}
        </div>
      </div>

      {/* ---- Table Editor dialog (modal, always fully visible) ---- */}
      {showTableEditor && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setShowTableEditor(false)} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col border border-[var(--border-color)]">
            <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-color)] shrink-0">
              <h4 className="font-semibold text-ink-900">{lang === 'zh' ? '表格编辑器' : 'Table Editor'}</h4>
              <div className="flex gap-1.5">
                <button type="button" onClick={addTableRow} className="text-xs px-2.5 py-1.5 bg-[var(--bg-input)] border border-[var(--border-color)] rounded hover:border-spindle-400">+ {lang === 'zh' ? '行' : 'Row'}</button>
                <button type="button" onClick={removeTableRow} className="text-xs px-2.5 py-1.5 bg-[var(--bg-input)] border border-[var(--border-color)] rounded hover:border-spindle-400">- {lang === 'zh' ? '行' : 'Row'}</button>
                <button type="button" onClick={addTableCol} className="text-xs px-2.5 py-1.5 bg-[var(--bg-input)] border border-[var(--border-color)] rounded hover:border-spindle-400">+ {lang === 'zh' ? '列' : 'Col'}</button>
                <button type="button" onClick={removeTableCol} className="text-xs px-2.5 py-1.5 bg-[var(--bg-input)] border border-[var(--border-color)] rounded hover:border-spindle-400">- {lang === 'zh' ? '列' : 'Col'}</button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4">
              <table className="w-full text-xs border-collapse">
                <tbody>
                  {tableCells.map((row, r) => (
                    <tr key={r} className={r === 0 ? 'bg-[var(--primary-soft)]' : ''}>
                      {row.map((cell, c) => (
                        <td key={c} className="border border-[var(--border-color)] p-0">
                          <input
                            className="w-full px-2 py-1.5 text-xs bg-transparent outline-none"
                            value={cell}
                            onChange={(e) => updateTableCell(r, c, e.target.value)}
                            placeholder={r === 0 ? (lang === 'zh' ? '表头' : 'Header') : (lang === 'zh' ? '数据' : 'Data')}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 border-t border-[var(--border-color)] shrink-0">
              <button type="button" onClick={() => setShowTableEditor(false)} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
              <button type="button" onClick={insertTableFromEditor} className="btn-primary text-xs">{lang === 'zh' ? '插入表格' : 'Insert Table'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ---- Insert Link dialog ---- */}
      {linkDlg && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setLinkDlg(false)} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-sm p-5 border border-[var(--border-color)]">
            <h4 className="font-semibold text-ink-900 mb-3">{lang === 'zh' ? '插入链接' : 'Insert Link'}</h4>
            <label className="label">{lang === 'zh' ? '链接文字' : 'Link text'}</label>
            <input autoFocus className="input mb-3" value={linkText} onChange={(e) => setLinkText(e.target.value)}
              placeholder={lang === 'zh' ? '链接文字' : 'link text'} />
            <label className="label">URL</label>
            <input className="input mb-4" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && confirmLink()} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLinkDlg(false)} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
              <button type="button" onClick={confirmLink} className="btn-primary text-xs">{lang === 'zh' ? '插入' : 'Insert'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ---- Insert Image dialog (local upload OR URL) ---- */}
      {imgDlg && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setImgDlg(false)} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-sm p-5 border border-[var(--border-color)]">
            <h4 className="font-semibold text-ink-900 mb-3">{lang === 'zh' ? '插入图片' : 'Insert Image'}</h4>
            <label className="label">{lang === 'zh' ? '替代文字 (alt)' : 'Alt text'}</label>
            <input className="input mb-4" value={imgAlt} onChange={(e) => setImgAlt(e.target.value)}
              placeholder={lang === 'zh' ? '例如：图 1 凝胶电泳' : 'e.g. Figure 1 gel electrophoresis'} />

            <input ref={imgFileRef} type="file" accept="image/*" className="hidden" onChange={handleImageFile} />
            <button type="button" onClick={() => imgFileRef.current?.click()} className="w-full btn-primary justify-center mb-4">
              <Image className="w-4 h-4" />
              {lang === 'zh' ? '上传本地图片' : 'Upload Local Image'}
            </button>

            <div className="flex items-center gap-2 mb-3">
              <div className="flex-1 h-px bg-[var(--border-color)]" />
              <span className="text-xs text-ink-400">{lang === 'zh' ? '或使用图片链接' : 'or use an image URL'}</span>
              <div className="flex-1 h-px bg-[var(--border-color)]" />
            </div>
            <div className="flex gap-2">
              <input className="input flex-1" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && insertImageUrl()} />
              <button type="button" onClick={insertImageUrl} className="btn-secondary text-xs shrink-0">{lang === 'zh' ? '插入' : 'Insert'}</button>
            </div>
            <div className="flex justify-end mt-4">
              <button type="button" onClick={() => setImgDlg(false)} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ---- Insert LaTeX Math dialog ---- */}
      {mathDlg && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setMathDlg(false)} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-sm p-5 border border-[var(--border-color)]">
            <h4 className="font-semibold text-ink-900 mb-3">{lang === 'zh' ? '插入 LaTeX 公式' : 'Insert LaTeX Equation'}</h4>
            <input autoFocus className="input mb-4 font-mono" value={mathEq} onChange={(e) => setMathEq(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && confirmMath()} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setMathDlg(false)} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
              <button type="button" onClick={confirmMath} className="btn-primary text-xs">{lang === 'zh' ? '插入' : 'Insert'}</button>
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
    </div>
  );
}

function ToolbarBtn({ icon, onClick, title }: { icon: React.ReactNode; onClick: () => void; title: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] transition-colors"
      title={title}
    >
      {icon}
    </button>
  );
}
