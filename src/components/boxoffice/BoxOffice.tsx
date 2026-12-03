// =====================================================================
// BoxOffice — multi-format document workspace (M5g tabbed, inline)
// Formats: Word-like, Markdown/Protocol, Plain Text, Python, Spreadsheet, Slides
// =====================================================================

import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { useStore } from '@/stores';
import type { EditorTab } from '@/stores';
import type { Protocol, DocType } from '@/types';
import { ProtocolForm } from '@/components/protocols/Protocols';
import { WordEditor } from './editors/word/WordEditor';
import { workbookToAoa } from './editors/spreadsheet-utils';
import { DocumentTabs } from './DocumentTabs';
import { DirtyConfirmDialog } from '@/components/DirtyConfirmDialog';

const SpreadsheetEditor = lazy(() => import('./editors/SpreadsheetEditor').then((m) => ({ default: m.SpreadsheetEditor })));
const SlidesEditor = lazy(() => import('./editors/SlidesEditor').then((m) => ({ default: m.SlidesEditor })));
const CodeEditor = lazy(() => import('./editors/CodeEditor').then((m) => ({ default: m.CodeEditor })));
import {
  Plus, X, FileText, FileCode, File as FileIcon, FlaskConical, LayoutGrid, FileSpreadsheet, Presentation,
  ChevronDown, Pencil, FolderOpen, Brain, Trash2, FileDigit, TerminalSquare,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getActiveAIProvider } from '@/lib/ai/storage';
import {
  pickOpenDocument,
  docTypeFromExtension,
  OFFICE_FORMATS,
} from '@/lib/fileFormats';
import { CODE_LANGUAGES } from '@/lib/editor/codeFormats';
import { readDocumentFile } from '@/lib/importFiles';
import { readLabDoc } from '@/lib/labdoc';
import { isTauri } from '@/lib/tauri';
import { popOutDocument } from '@/lib/detachedWindow';
import { PdfTools } from './pdf/PdfTools';
import { TerminalPanel } from './terminal/TerminalPanel';

const FORMAT_ACCENT: Record<DocType, { soft: string; solid: string }> = {
  word: { soft: 'var(--cat-blue-soft)', solid: 'var(--cat-blue)' },
  markdown: { soft: 'var(--cat-orange-soft)', solid: 'var(--cat-orange)' },
  text: { soft: 'var(--cat-cyan-soft)', solid: 'var(--cat-cyan)' },
  python: { soft: 'var(--cat-emerald-soft)', solid: 'var(--cat-emerald)' },
  code: { soft: 'var(--cat-emerald-soft)', solid: 'var(--cat-emerald)' },
  spreadsheet: { soft: 'var(--cat-violet-soft)', solid: 'var(--cat-violet)' },
  slides: { soft: 'var(--cat-rose-soft)', solid: 'var(--cat-rose)' },
};

const DOC_META: Record<DocType, {
  label: string; labelZh: string; desc: string; descZh: string;
  icon: any;
}> = {
  word: {
    label: 'Word', labelZh: '文档',
    desc: 'Rich text document with tables, images & styles',
    descZh: '富文本文档，支持表格、图片和样式',
    icon: FileText,
  },
  markdown: {
    label: 'Markdown', labelZh: 'Markdown',
    desc: 'Protocol / notes in Markdown with step checklist',
    descZh: 'Markdown 格式的实验协议 / 笔记（含步骤清单）',
    icon: FlaskConical,
  },
  text: {
    label: 'Plain Text', labelZh: '纯文本',
    desc: 'Simple plain text notes (.txt)',
    descZh: '简单的纯文本笔记 (.txt)',
    icon: FileIcon,
  },
  python: {
    label: 'Python', labelZh: 'Python',
    desc: 'Python script with syntax highlighting (.py)',
    descZh: '带语法高亮的 Python 脚本 (.py)',
    icon: FileCode,
  },
  code: {
    label: 'Code Editor', labelZh: '代码编辑器',
    desc: 'Scripts & bio data: Python, bash, R, FASTA, VCF, BED, GFF and more',
    descZh: '脚本与生物数据：Python、bash、R、FASTA、VCF、BED、GFF 等',
    icon: FileCode,
  },
  spreadsheet: {
    label: 'Spreadsheet', labelZh: '表格',
    desc: 'Excel-style spreadsheet with formulas & formatting',
    descZh: '支持公式和格式的 Excel 风格表格',
    icon: FileSpreadsheet,
  },
  slides: {
    label: 'Slides', labelZh: '幻灯片',
    desc: 'PowerPoint-like slides with text, images & shapes',
    descZh: '类似 PowerPoint 的幻灯片，支持文本、图片和形状',
    icon: Presentation,
  },
};

const DOC_ORDER: DocType[] = ['word', 'markdown', 'code', 'spreadsheet', 'slides'];

function defaultDescription(_docType: DocType): string {
  return '';
}

function readFilePath(path: string): Promise<string> {
  return (async () => {
    if (!isTauri()) throw new Error('File access requires Tauri');
    const ext = path.split('.').pop()?.toLowerCase() || '';
    if (ext === 'labdoc') {
      const doc = await readLabDoc(path);
      return doc.content;
    }
    const { readFile } = await import('@tauri-apps/plugin-fs');
    const bytes = await readFile(path);
    const file = new File([bytes], path.split('/').pop() || 'file');
    const imported = await readDocumentFile(file);
    return imported.content;
  })();
}

function requestAsyncSave(tabId: string): Promise<boolean> {
  return new Promise((resolve) => {
    const requestId = `${tabId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const onResponse = (e: Event) => {
      const detail = (e as CustomEvent).detail as { requestId: string; success: boolean } | undefined;
      if (detail?.requestId === requestId) {
        window.removeEventListener('tab-save-response', onResponse);
        resolve(detail.success);
      }
    };
    window.addEventListener('tab-save-response', onResponse);
    window.dispatchEvent(new CustomEvent('tab-save-request-async', {
      detail: { tabId, requestId },
    }));
    // Safety timeout: if the editor never responds, proceed anyway.
    setTimeout(() => {
      window.removeEventListener('tab-save-response', onResponse);
      resolve(false);
    }, 5000);
  });
}

export function BoxOffice() {
  const navigate = useNavigate();
  const protocols = useStore((s) => s.protocols);
  const settings = useStore((s) => s.settings);
  const pendingDetachedReturn = useStore((s) => s.pendingDetachedReturn);
  const clearPendingDetachedReturn = useStore((s) => s.clearPendingDetachedReturn);
  const pendingFileOpen = useStore((s) => s.pendingFileOpen);
  const setPendingFileOpen = useStore((s) => s.setPendingFileOpen);
  const tabs = useStore((s) => s.boxOfficeTabs);
  const activeTabId = useStore((s) => s.activeBoxOfficeTabId);
  const addBoxOfficeTab = useStore((s) => s.addBoxOfficeTab);
  const activateBoxOfficeTab = useStore((s) => s.activateBoxOfficeTab);
  const closeBoxOfficeTab = useStore((s) => s.closeBoxOfficeTab);
  const updateBoxOfficeTabProtocol = useStore((s) => s.updateBoxOfficeTabProtocol);
  const setBoxOfficeTabDirty = useStore((s) => s.setBoxOfficeTabDirty);
  const ensureLibraryTab = useStore((s) => s.ensureLibraryTab);
  const ensurePdfToolsTab = useStore((s) => s.ensurePdfToolsTab);
  const ensureTerminalTab = useStore((s) => s.ensureTerminalTab);
  const addProtocol = useStore((s) => s.addProtocol);
  const addFileBackedProtocol = useStore((s) => s.addFileBackedProtocol);
  const updateProtocol = useStore((s) => s.updateProtocol);
  const deleteProtocol = useStore((s) => s.deleteProtocol);
  const lang = settings.language;

  const [showPicker, setShowPicker] = useState(false);
  const [namingType, setNamingType] = useState<DocType | null>(null);
  const [docName, setDocName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [newDocLang, setNewDocLang] = useState('plaintext');

  const [renaming, setRenaming] = useState<Protocol | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);

  const [closingTabId, setClosingTabId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    ensureLibraryTab();
  }, [ensureLibraryTab]);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0] || null;

  const openDocument = useCallback(async (p: Protocol) => {
    // Remote-backed docs (settings.remote) refresh from the server through
    // the terminal's live ssh session; when unreachable, the last saved
    // library copy opens instead — content is never lost.
    const remoteMeta = (p.settings as any)?.remote as { host: string; path: string } | undefined;
    const fetchRemote = async (): Promise<string> => {
      const { resolveSocketForHost } = await import('@/lib/terminalShim');
      const { fetchRemoteText } = await import('@/lib/remoteFs');
      const socket = await resolveSocketForHost(remoteMeta!.host);
      if (!socket) throw new Error(`no live terminal session to ${remoteMeta!.host}`);
      return fetchRemoteText(remoteMeta!.host, socket, remoteMeta!.path);
    };
    const existing = tabs.find((t) => t.protocolId === p.id && !t.isLibrary);
    if (existing) {
      if (p.filePath) {
        try {
          const content = await readFilePath(p.filePath);
          // Refresh file content and snapshot.
          updateBoxOfficeTabProtocol(existing.id, {});
          // Update the snapshot directly since updateBoxOfficeTabProtocol only refreshes from DB.
          const latest = useStore.getState().protocols.find((x) => x.id === p.id);
          useStore.setState((state) => ({
            boxOfficeTabs: state.boxOfficeTabs.map((t) =>
              t.id === existing.id
                ? { ...t, protocolSnapshot: latest || p, fileContent: content, fileError: null, dirty: false }
                : t
            ),
          }));
        } catch (err: any) {
          useStore.setState((state) => ({
            boxOfficeTabs: state.boxOfficeTabs.map((t) =>
              t.id === existing.id ? { ...t, fileError: err?.message || String(err) } : t
            ),
          }));
        }
      } else if (remoteMeta) {
        // Never clobber unsaved edits with a server refresh.
        if (!existing.dirty) {
          try {
            const content = await fetchRemote();
            updateBoxOfficeTabProtocol(existing.id, { description: content });
            const latest = useStore.getState().protocols.find((x) => x.id === p.id);
            useStore.setState((state) => ({
              boxOfficeTabs: state.boxOfficeTabs.map((t) =>
                t.id === existing.id
                  ? { ...t, protocolSnapshot: latest || p, fileContent: content, fileError: null, dirty: false }
                  : t
              ),
            }));
          } catch {
            // Server unreachable — keep the open tab exactly as it is.
          }
        }
      }
      activateBoxOfficeTab(existing.id);
      return;
    }

    if (p.filePath) {
      try {
        const content = await readFilePath(p.filePath);
        addBoxOfficeTab(p, content, null);
      } catch (err: any) {
        addBoxOfficeTab(p, null, err?.message || String(err));
      }
    } else if (remoteMeta) {
      try {
        const content = await fetchRemote();
        updateProtocol(p.id, { description: content });
        const fresh = useStore.getState().protocols.find((x) => x.id === p.id) || p;
        addBoxOfficeTab(fresh, content, null);
      } catch {
        // Offline: open the last saved library copy.
        addBoxOfficeTab(p, null, null);
      }
    } else {
      addBoxOfficeTab(p, null, null);
    }
  }, [tabs, addBoxOfficeTab, activateBoxOfficeTab, updateBoxOfficeTabProtocol]);

  useEffect(() => {
    if (pendingDetachedReturn) {
      const p = protocols.find((x) => x.id === pendingDetachedReturn);
      if (p) openDocument(p);
      clearPendingDetachedReturn();
    }
  }, [pendingDetachedReturn, protocols, clearPendingDetachedReturn, openDocument]);

  useEffect(() => {
    if (pendingFileOpen) {
      const p = protocols.find((x) => x.filePath === pendingFileOpen);
      if (p) openDocument(p);
      setPendingFileOpen(null);
    }
  }, [pendingFileOpen, protocols, setPendingFileOpen, openDocument]);

  const promptCloseTab = useCallback((tabId: string) => {
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab || tab.isLibrary) return;
    if (tab.dirty) {
      setClosingTabId(tabId);
      return;
    }
    closeBoxOfficeTab(tabId);
  }, [tabs, closeBoxOfficeTab]);

  const saveAndCloseTab = useCallback(async () => {
    if (!closingTabId) return;
    await requestAsyncSave(closingTabId);
    closeBoxOfficeTab(closingTabId);
    setClosingTabId(null);
  }, [closingTabId, closeBoxOfficeTab]);

  const discardAndCloseTab = useCallback(() => {
    if (!closingTabId) return;
    closeBoxOfficeTab(closingTabId);
    setClosingTabId(null);
  }, [closingTabId, closeBoxOfficeTab]);

  const cancelCloseTab = useCallback(() => {
    setClosingTabId(null);
  }, []);

  const handlePopOut = useCallback(async (tabId: string) => {
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab || tab.isLibrary || tab.isPdfTools || tab.isTerminal) return;
    // Await the editor's save so the detached window sees the exact latest content.
    if (tab.dirty) {
      await requestAsyncSave(tabId);
    }
    const p = useStore.getState().protocols.find((x) => x.id === tab.protocolId) || tab.protocolSnapshot;
    await popOutDocument(p.id, p.filePath || undefined);
    closeBoxOfficeTab(tabId);
  }, [tabs, closeBoxOfficeTab]);

  const handleOpenFile = async () => {
    const path = await pickOpenDocument();
    if (!path) return;
    try {
      const content = await readFilePath(path);
      const ext = path.split('.').pop()?.toLowerCase() || '';
      const docType = docTypeFromExtension(ext) || 'text';
      const title = path.replace(/\\/g, '/').split('/').pop()?.replace(/\.[^.]+$/, '') || 'Untitled';
      const existing = protocols.find((p) => p.filePath === path);
      if (existing) {
        openDocument(existing);
      } else {
        const newId = addFileBackedProtocol(
          {
            title,
            steps: [],
            category: '',
            tags: [],
            projectId: null,
            docType,
            settings: {},
          },
          path
        );
        const created = useStore.getState().protocols.find((p) => p.id === newId);
        if (created) {
          addBoxOfficeTab(created, content, null);
        }
      }
      setFileError(null);
    } catch (err: any) {
      setFileError(err?.message || String(err));
    }
  };

  const openNameDialog = (docType: DocType) => {
    setNamingType(docType);
    setDocName('');
    setNameError(null);
    setNewDocLang('plaintext');
    setShowPicker(false);
  };

  const closeNameDialog = () => {
    setNamingType(null);
    setDocName('');
    setNameError(null);
  };

  const confirmCreate = () => {
    if (!namingType) return;
    const trimmed = docName.trim();
    if (!trimmed) {
      setNameError(lang === 'zh' ? '请输入文档名称' : 'Please enter a document name');
      return;
    }

    const newId = addProtocol({
      title: trimmed,
      description: defaultDescription(namingType),
      steps: [],
      category: '',
      tags: [],
      projectId: null,
      docType: namingType,
      // Code documents remember their chosen format so the editor opens with
      // the right syntax mode and Save As defaults to the matching extension.
      settings: namingType === 'code' ? { editorLanguage: newDocLang } : {},
    });

    const created = useStore.getState().protocols.find((p) => p.id === newId);
    closeNameDialog();
    if (created) addBoxOfficeTab(created, null, null);
  };

  const openRename = (p: Protocol, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenaming(p);
    setRenameValue(p.title);
    setRenameError(null);
  };

  const closeRename = () => {
    setRenaming(null);
    setRenameValue('');
    setRenameError(null);
  };

  const confirmRename = () => {
    if (!renaming) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenameError(lang === 'zh' ? '请输入文档名称' : 'Please enter a document name');
      return;
    }
    updateProtocol(renaming.id, { title: trimmed });
    closeRename();
  };

  const stripForPreview = (p: Protocol) => {
    if (p.filePath) {
      return p.filePath;
    }
    if (p.docType === 'word') {
      const el = document.createElement('div');
      el.innerHTML = p.description;
      return (el.textContent || '').slice(0, 120);
    }
    if (p.docType === 'spreadsheet') {
      try {
        const data = JSON.parse(p.description);
        const aoa = workbookToAoa(data as any);
        const text = aoa.map((row) => row.join(' ')).join(' ');
        return text.slice(0, 120);
      } catch {
        return p.description.slice(0, 120);
      }
    }
    if (p.docType === 'slides') {
      try {
        const data = JSON.parse(p.description);
        const text = (data.slides || [])
          .flatMap((s: any) => (s.elements || [])
            .filter((e: any) => e.type === 'text')
            .map((e: any) => e.content || ''))
          .join(' ');
        return text.slice(0, 120);
      } catch {
        return p.description.slice(0, 120);
      }
    }
    return p.description.replace(/[#*_`]/g, '').slice(0, 120);
  };

  const filtered = protocols.filter((p) =>
    p.title.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase()) ||
    (p.filePath || '').toLowerCase().includes(search.toLowerCase())
  );

  /** Delete a document (and close its tab if open). */
  const handleDelete = (p: Protocol, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(lang === 'zh' ? `删除“${p.title}”？此操作不可撤销。` : `Delete "${p.title}"? This cannot be undone.`)) return;
    const tab = tabs.find((t) => t.protocolId === p.id && !t.isLibrary);
    if (tab) closeBoxOfficeTab(tab.id);
    deleteProtocol(p.id);
  };

  /** Extract plain text of a document for the AI chat attachment. */
  const docTextForAI = (p: Protocol, tabId?: string): string => {
    const tab = tabId ? tabs.find((t) => t.id === tabId) : tabs.find((t) => t.protocolId === p.id && !t.isLibrary);
    const raw = (tab?.fileContent ?? p.description) || '';
    const docType = p.docType || 'markdown';
    let text = '';
    if (docType === 'word') {
      const el = document.createElement('div');
      el.innerHTML = raw;
      text = el.textContent || '';
    } else if (docType === 'spreadsheet') {
      try {
        const aoa = workbookToAoa(JSON.parse(raw) as any);
        text = aoa.map((row) => row.join('\t')).join('\n');
      } catch {
        text = raw;
      }
    } else if (docType === 'slides') {
      try {
        const data = JSON.parse(raw);
        text = (data.slides || [])
          .map((s: any, i: number) => {
            const body = (s.elements || [])
              .filter((e: any) => e.type === 'text')
              .map((e: any) => e.content || '')
              .join(' ');
            return `Slide ${i + 1}: ${body}`;
          })
          .join('\n');
      } catch {
        text = raw;
      }
    } else {
      text = raw;
    }
    return text.slice(0, 8000);
  };

  /** Attach the active document to the AI chat (no auto prompt). */
  const handleAskAI = () => {
    if (!activeTab || activeTab.isLibrary) return;
    const p = activeTab.protocolSnapshot;
    const meta = lang === 'zh'
      ? `BoxOffice 文档：${p.title}（${DOC_META[p.docType || 'markdown']?.labelZh || p.docType}）`
      : `BoxOffice document: ${p.title} (${DOC_META[p.docType || 'markdown']?.label || p.docType})`;
    navigate('/ai', {
      state: {
        attach: {
          title: p.title,
          meta,
          text: docTextForAI(p, activeTab.id),
          usedPdf: true, // content is complete — no web search needed
          kind: 'document',
        },
      },
    });
  };

  const FormatCard = ({ type, compact = false }: { type: DocType; compact?: boolean }) => {
    const meta = DOC_META[type];
    const accent = FORMAT_ACCENT[type];
    const Icon = meta.icon;
    return (
      <button
        onClick={() => openNameDialog(type)}
        className={`card card-hover text-left group ${compact ? 'p-4' : 'p-5'}`}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <span
            className="inline-flex items-center justify-center rounded-lg shrink-0"
            style={{ width: compact ? 40 : 48, height: compact ? 40 : 48, backgroundColor: accent.soft, color: accent.solid }}
          >
            <Icon className={compact ? 'w-5 h-5' : 'w-6 h-6'} />
          </span>
          <span
            className="badge shrink-0 border"
            style={{
              backgroundColor: accent.soft,
              color: accent.solid,
              borderColor: `color-mix(in srgb, ${accent.solid} 25%, transparent)`,
            }}
          >
            {lang === 'zh' ? meta.labelZh : meta.label}
          </span>
        </div>
        <p className={`text-[var(--text-secondary)] ${compact ? 'text-xs' : 'text-sm'}`}>
          {lang === 'zh' ? meta.descZh : meta.desc}
        </p>
      </button>
    );
  };

  const LibraryView = () => (
    <div className="h-full overflow-auto p-6">
      {fileError && (
        <div className="mb-4 p-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger)] text-sm text-[var(--danger)]">
          {lang === 'zh' ? '无法打开文件：' : 'Could not open file: '}{fileError}
        </div>
      )}

      {/* Create — DOCUMENTS box (all formats) + PDF Tools + Terminal in one row */}
      <div className="mb-8 flex flex-col xl:flex-row gap-3">
        {/* DOCUMENTS: the five document formats in one rectangle */}
        <div className="card p-5 xl:flex-1 min-w-0">
          <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-4">
            {lang === 'zh' ? '文档' : 'Documents'}
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {DOC_ORDER.map((t) => {
              const meta = DOC_META[t];
              const accent = FORMAT_ACCENT[t];
              const Icon = meta.icon;
              return (
                <button
                  key={t}
                  onClick={() => openNameDialog(t)}
                  className="flex flex-col items-center gap-2.5 p-3 rounded-xl hover:bg-[var(--bg-elevated)] transition-colors"
                  title={lang === 'zh' ? meta.descZh : meta.desc}
                >
                  <span
                    className="inline-flex items-center justify-center w-14 h-14 rounded-2xl shrink-0"
                    style={{ backgroundColor: accent.soft, color: accent.solid }}
                  >
                    <Icon className="w-7 h-7" />
                  </span>
                  <span className="text-sm font-semibold text-[var(--text-primary)] text-center leading-tight">
                    {lang === 'zh' ? meta.labelZh : meta.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        {/* PDF Tools — separate box */}
        <button
          onClick={ensurePdfToolsTab}
          className="card card-hover p-5 xl:w-48 flex flex-col items-center justify-center gap-3 text-center shrink-0"
        >
          <span
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl shrink-0"
            style={{ backgroundColor: 'var(--cat-red-soft)', color: 'var(--cat-red)' }}
          >
            <FileDigit className="w-7 h-7" />
          </span>
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            {lang === 'zh' ? 'PDF 工具' : 'PDF Tools'}
          </span>
          <span className="text-xs text-[var(--text-muted)] leading-tight">
            {lang === 'zh' ? '合并 · 拆分 · 旋转 · 纠偏' : 'Merge · split · rotate · deskew'}
          </span>
        </button>
        {/* Terminal — separate box */}
        <button
          onClick={ensureTerminalTab}
          className="card card-hover p-5 xl:w-48 flex flex-col items-center justify-center gap-3 text-center shrink-0"
        >
          <span
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl shrink-0"
            style={{ backgroundColor: 'var(--cat-cyan-soft)', color: 'var(--cat-cyan)' }}
          >
            <TerminalSquare className="w-7 h-7" />
          </span>
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            {lang === 'zh' ? '终端' : 'Terminal'}
          </span>
          <span className="text-xs text-[var(--text-muted)] leading-tight">
            {lang === 'zh' ? '完整 shell · ssh · 文件侧边栏' : 'Full shell · ssh · file sidebar'}
          </span>
        </button>
      </div>

      {/* Documents — simple list, not icon cards */}
      <div className="flex items-center justify-between mb-2">
        <div className="jelly-section mb-0">
          <span className="jelly-num" style={{ color: 'var(--cat-violet)' }}>01</span>
          <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">
            {lang === 'zh' ? '我的文档' : 'My documents'}
          </p>
        </div>
        <input
          className="input max-w-xs text-xs py-1.5"
          placeholder={lang === 'zh' ? '搜索文档...' : 'Search documents...'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state max-w-xl mx-auto mt-8">
          <div className="empty-state-icon">
            <LayoutGrid className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
            {lang === 'zh' ? '还没有文档' : 'No documents yet'}
          </h3>
          <p className="text-sm text-[var(--text-secondary)] mb-5">
            {lang === 'zh'
              ? '点击上方任意格式创建文档，或打开一个已有文件。'
              : 'Pick a format above to create a document, or open an existing file.'}
          </p>
          <button onClick={handleOpenFile} className="btn-secondary">
            <FolderOpen className="w-4 h-4" />
            {lang === 'zh' ? '打开文件' : 'Open File'}
          </button>
        </div>
      ) : (
        <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] divide-y divide-[var(--border-color)] overflow-hidden">
          {filtered.map((p) => {
            const meta = DOC_META[p.docType || 'markdown'] || DOC_META.markdown;
            const accent = FORMAT_ACCENT[p.docType || 'markdown'] || FORMAT_ACCENT.markdown;
            const created = (p.createdAt || '').slice(0, 10);
            return (
              <div
                key={p.id}
                onClick={() => openDocument(p)}
                className="group flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-[var(--bg-elevated)] transition-colors"
              >
                <span
                  className="badge text-[10px] shrink-0 border w-20 justify-center"
                  style={{
                    backgroundColor: accent.soft,
                    color: accent.solid,
                    borderColor: `color-mix(in srgb, ${accent.solid} 25%, transparent)`,
                  }}
                >
                  {lang === 'zh' ? meta.labelZh : meta.label}
                </span>
                <button
                  onClick={(e) => { e.stopPropagation(); openDocument(p); }}
                  className="flex-1 min-w-0 truncate text-left text-sm font-medium text-[var(--text-primary)] hover:text-[var(--primary)]"
                >
                  {p.title}
                </button>
                {p.filePath ? (
                  <span className="hidden md:block w-64 truncate text-xs text-[var(--text-muted)]" title={p.filePath}>
                    {p.filePath}
                  </span>
                ) : (
                  <span className="hidden md:block w-64 truncate text-xs text-[var(--text-muted)]">
                    {stripForPreview(p)}
                  </span>
                )}
                {p.filePath && (
                  <span className="badge text-[10px] shrink-0 border bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-color)]">
                    {lang === 'zh' ? '外部' : 'External'}
                  </span>
                )}
                <span className="hidden sm:block w-20 text-right text-xs text-[var(--text-muted)] shrink-0">
                  {created}
                </span>
                <span className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  {!p.filePath && (
                    <button
                      onClick={(e) => openRename(p, e)}
                      className="p-1.5 rounded hover:bg-[var(--bg-page)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      title={lang === 'zh' ? '重命名' : 'Rename'}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={(e) => handleDelete(p, e)}
                    className="p-1.5 rounded hover:bg-[var(--danger-soft)] text-[var(--text-muted)] hover:text-[var(--danger)]"
                    title={lang === 'zh' ? '删除' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderEditor = (tab: EditorTab) => {
    const p = tab.protocolSnapshot;
    const docType = p.docType || 'markdown';
    const common = {
      initial: p,
      fileContent: tab.fileContent || undefined,
      onSave: (partial: Partial<Protocol>) => updateBoxOfficeTabProtocol(tab.id, partial),
      onClose: () => promptCloseTab(tab.id),
      isActive: activeTabId === tab.id,
      onDirtyChange: (dirty: boolean) => setBoxOfficeTabDirty(tab.id, dirty),
      tabId: tab.id,
      inline: true,
    };

    switch (docType) {
      case 'markdown':
        return (
          <ProtocolForm
            {...common}
            onDelete={p.id ? () => { deleteProtocol(p.id); } : undefined}
          />
        );
      case 'word':
        return (
          <WordEditor
            {...common}
            onDelete={p.id ? () => { deleteProtocol(p.id); } : undefined}
          />
        );
      case 'text':
      case 'python':
      case 'code':
        return (
          <Suspense fallback={
            <div className="flex-1 flex items-center justify-center bg-[var(--bg-page)]">
              <div className="card px-6 py-4 text-sm text-[var(--text-muted)]">
                {lang === 'zh' ? '加载代码编辑器…' : 'Loading code editor…'}
              </div>
            </div>
          }>
            <CodeEditor
              {...common}
              onDelete={p.id ? () => { deleteProtocol(p.id); } : undefined}
            />
          </Suspense>
        );
      case 'spreadsheet':
        return (
          <Suspense fallback={
            <div className="flex-1 flex items-center justify-center bg-[var(--bg-page)]">
              <div className="card px-6 py-4 text-sm text-[var(--text-muted)]">
                {lang === 'zh' ? '加载表格编辑器…' : 'Loading spreadsheet editor…'}
              </div>
            </div>
          }>
            <SpreadsheetEditor
              {...common}
              onDelete={p.id ? () => { deleteProtocol(p.id); } : undefined}
            />
          </Suspense>
        );
      case 'slides':
        return (
          <Suspense fallback={
            <div className="flex-1 flex items-center justify-center bg-[var(--bg-page)]">
              <div className="card px-6 py-4 text-sm text-[var(--text-muted)]">
                {lang === 'zh' ? '加载幻灯片编辑器…' : 'Loading slides editor…'}
              </div>
            </div>
          }>
            <SlidesEditor
              {...common}
              onDelete={p.id ? () => { deleteProtocol(p.id); } : undefined}
            />
          </Suspense>
        );
      default:
        return null;
    }
  };

  return (
    <div className="fade-in flex flex-col h-full">
      <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color)] shrink-0 bg-[var(--bg-page)]">
        <div>
          <h2 className="section-title">BoxOffice</h2>
          <p className="section-subtitle">
            {lang === 'zh'
              ? '多格式文档工作区：Word、Markdown、代码/数据、表格、幻灯片'
              : 'Multi-format documents: Word, Markdown, Code & Data, Spreadsheet & Slides'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {getActiveAIProvider() && (
            <button
              onClick={handleAskAI}
              disabled={!activeTab || activeTab.isLibrary}
              className="btn-secondary shrink-0 text-xs py-2 px-3 disabled:opacity-40"
              title={lang === 'zh' ? '就当前文档向 AI 提问' : 'Ask AI about the active document'}
            >
              <Brain className="w-4 h-4" />
              <span className="hidden sm:inline">{lang === 'zh' ? '问 AI' : 'Ask AI'}</span>
            </button>
          )}
          <button
            onClick={handleOpenFile}
            className="btn-secondary shrink-0 text-xs py-2 px-3"
            title={lang === 'zh' ? '打开文件' : 'Open File'}
          >
            <FolderOpen className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'zh' ? '打开文件' : 'Open File'}</span>
          </button>
          <button
            onClick={() => setShowPicker(true)}
            className="btn-primary shrink-0 text-xs py-2 px-3"
            title={lang === 'zh' ? '新建文档' : 'New document'}
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'zh' ? '新建' : 'New'}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <DocumentTabs
        tabs={tabs.map((t) => ({
          id: t.id,
          protocol: t.isLibrary
            ? {
                id: 0,
                title: lang === 'zh' ? '文档库' : 'Library',
                description: '',
                steps: [],
                category: '',
                tags: [],
                projectId: null,
                docType: 'markdown',
                settings: {},
                createdAt: '',
              }
            : t.isPdfTools
              ? { ...t.protocolSnapshot, title: lang === 'zh' ? 'PDF 工具' : 'PDF Tools' }
              : t.isTerminal
                ? { ...t.protocolSnapshot, title: lang === 'zh' ? '终端' : 'Terminal' }
                : t.protocolSnapshot,
          dirty: t.dirty,
          isLibrary: t.isLibrary,
          isPdfTools: t.isPdfTools,
          isTerminal: t.isTerminal,
        }))}
        activeTabId={activeTabId}
        lang={lang}
        onActivate={activateBoxOfficeTab}
        onClose={promptCloseTab}
        onPopOut={handlePopOut}
        onNew={() => setShowPicker(true)}
      />

      <div className="flex-1 min-h-0 relative bg-[var(--bg-page)]">
        {activeTab?.isLibrary && <LibraryView />}
        {tabs.map((tab) => {
          if (tab.isLibrary) return null;
          if (tab.isPdfTools) {
            return (
              <div
                key={tab.id}
                className={activeTabId === tab.id ? 'absolute inset-0 flex flex-col' : 'hidden'}
              >
                <PdfTools lang={lang} active={activeTabId === tab.id} />
              </div>
            );
          }
          if (tab.isTerminal) {
            return (
              <div
                key={tab.id}
                className={activeTabId === tab.id ? 'absolute inset-0 flex flex-col' : 'hidden'}
              >
                <TerminalPanel lang={lang} active={activeTabId === tab.id} />
              </div>
            );
          }
          return (
            <div
              key={tab.id}
              className={activeTabId === tab.id ? 'absolute inset-0 flex flex-col' : 'hidden'}
            >
              {renderEditor(tab)}
            </div>
          );
        })}
      </div>

      {/* Format picker (compact fallback) */}
      {showPicker && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setShowPicker(false)} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-lg p-6 border border-[var(--border-color)]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                {lang === 'zh' ? '选择文档格式' : 'Choose a format'}
              </h3>
              <button onClick={() => setShowPicker(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {DOC_ORDER.map((t) => (
                <FormatCard key={t} type={t} compact />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Document name dialog */}
      {namingType && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={closeNameDialog} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-md p-6 border border-[var(--border-color)]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                {lang === 'zh' ? '命名文档' : 'Name your document'}
              </h3>
              <button onClick={closeNameDialog} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="label" htmlFor="doc-name-input">
              {lang === 'zh' ? '文档名称' : 'Document name'}
            </label>
            <input
              id="doc-name-input"
              autoFocus
              className={`input ${nameError ? 'border-[var(--danger)] focus:border-[var(--danger)]' : ''}`}
              placeholder={lang === 'zh' ? '例如：实验笔记' : 'e.g. Experiment notes'}
              value={docName}
              onChange={(e) => { setDocName(e.target.value); if (nameError) setNameError(null); }}
              onKeyDown={(e) => { if (e.key === 'Enter') confirmCreate(); }}
            />
            {nameError && (
              <p className="text-xs text-[var(--danger)] mt-2">{nameError}</p>
            )}
            {namingType === 'code' ? (
              <div className="mt-4">
                <label className="label" htmlFor="doc-format-select">
                  {lang === 'zh' ? '文件格式' : 'File format'}
                </label>
                <select
                  id="doc-format-select"
                  className="input"
                  value={newDocLang}
                  onChange={(e) => setNewDocLang(e.target.value)}
                >
                  {CODE_LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label} (.{l.extensions[0]})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-[var(--text-muted)] mt-1.5">
                  {lang === 'zh'
                    ? '决定语法高亮和“另存为”的默认扩展名，之后可随时更改。'
                    : 'Sets syntax highlighting and the Save As extension — can be changed anytime.'}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] mt-3">
                {lang === 'zh' ? '格式：' : 'Format: '}
                {lang === 'zh' ? OFFICE_FORMATS[namingType].labelZh : OFFICE_FORMATS[namingType].label}
                {' '}(.{OFFICE_FORMATS[namingType].defaultExtension})
              </p>
            )}
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={closeNameDialog} className="btn-ghost text-xs py-2">
                {lang === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button onClick={confirmCreate} className="btn-primary text-xs py-2">
                {lang === 'zh' ? '创建' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename dialog */}
      {renaming && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={closeRename} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-md p-6 border border-[var(--border-color)]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                {lang === 'zh' ? '重命名文档' : 'Rename document'}
              </h3>
              <button onClick={closeRename} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="label" htmlFor="doc-rename-input">
              {lang === 'zh' ? '文档名称' : 'Document name'}
            </label>
            <input
              id="doc-rename-input"
              autoFocus
              className={`input ${renameError ? 'border-[var(--danger)] focus:border-[var(--danger)]' : ''}`}
              placeholder={lang === 'zh' ? '例如：实验笔记' : 'e.g. Experiment notes'}
              value={renameValue}
              onChange={(e) => { setRenameValue(e.target.value); if (renameError) setRenameError(null); }}
              onKeyDown={(e) => { if (e.key === 'Enter') confirmRename(); }}
            />
            {renameError && (
              <p className="text-xs text-[var(--danger)] mt-2">{renameError}</p>
            )}
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={closeRename} className="btn-ghost text-xs py-2">
                {lang === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button onClick={confirmRename} className="btn-primary text-xs py-2">
                {lang === 'zh' ? '保存' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close-tab confirmation */}
      <DirtyConfirmDialog
        open={!!closingTabId}
        lang={lang}
        onSave={saveAndCloseTab}
        onDiscard={discardAndCloseTab}
        onCancel={cancelCloseTab}
      />
    </div>
  );
}
