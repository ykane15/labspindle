// =====================================================================
// BoxOffice — Code Editor ("BioEdit")
// Single powerful editor for scripts, data and bioinformatics formats.
// Replaces the old Plain Text and Python editors: legacy 'text' and
// 'python' documents open here too.
//
// Large-file strategy: the document lives inside CodeMirror (viewport
// rendering); React never re-renders on keystroke — content is tracked
// in a ref and read on save. Above LARGE_FILE_CHARS, expensive extras
// (autocomplete, fold gutter, match highlighting) are disabled, but the
// file stays fully editable.
// =====================================================================

import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useStore } from '@/stores';
import type { Protocol } from '@/types';
import { useLabDocEditor } from '@/lib/useLabDocEditor';
import { codeSaveFilters, langById, langForExtension, CODE_LANGUAGES } from '@/lib/editor/codeFormats';
import { languageExtension } from '@/lib/editor/cmModes';
import { DirtyConfirmDialog } from '@/components/DirtyConfirmDialog';
import { SaveAsSplitButton } from '@/components/boxoffice/SaveAsMenu';
import CodeMirror from '@uiw/react-codemirror';
import type { EditorView, ViewUpdate } from '@codemirror/view';
import { EditorView as CMEditorView, keymap } from '@codemirror/view';
import { Prec } from '@codemirror/state';
import { openSearchPanel, selectNextOccurrence, search } from '@codemirror/search';
import {
  X, Trash2, FolderOpen, CheckCircle2, Copy, Save,
  Search, ArrowDownToLine, WrapText, Server,
} from 'lucide-react';
import { DetachedWindowButton } from '@/components/DetachedWindowButton';
import { returnAndReembed } from '@/lib/detachedWindow';

const LARGE_FILE_CHARS = 4 * 1024 * 1024;

/** Formats where soft wrap defaults on (long sequence/record lines). */
const WRAP_DEFAULT = new Set(['plaintext', 'fasta', 'genbank', 'embl', 'clustal', 'phylip']);

function detectLanguage(initial: Protocol | null): string {
  const fromPath = langForExtension(initial?.filePath?.split('.').pop());
  if (fromPath) return fromPath.id;
  const fromSettings = langById(initial?.settings?.editorLanguage);
  if (fromSettings) return fromSettings.id;
  if (initial?.docType === 'python') return 'python';
  const fromTitle = langForExtension(initial?.title?.split('.').pop());
  if (fromTitle) return fromTitle.id;
  return 'plaintext';
}

export function CodeEditor({ initial, fileContent, onSave, onDelete, onClose, isActive = true, onDirtyChange, tabId, inline = false }: {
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
  const dark = document.documentElement.getAttribute('data-theme') !== 'light';

  const title = initial?.title || '';
  const [initialText] = useState(() => fileContent ?? initial?.description ?? '');
  const contentRef = useRef(initialText);
  const viewRef = useRef<EditorView | null>(null);

  const [langId, setLangId] = useState(() => detectLanguage(initial));
  const [wrap, setWrap] = useState(() => WRAP_DEFAULT.has(detectLanguage(initial)));
  const [notice, setNotice] = useState<string | null>(null);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  const [gotoOpen, setGotoOpen] = useState(false);
  const [gotoValue, setGotoValue] = useState('');
  const gotoInputRef = useRef<HTMLInputElement>(null);
  const cursorTimer = useRef<number | null>(null);
  const pendingCursor = useRef({ line: 1, col: 1 });
  const openRef = useRef<HTMLInputElement>(null);

  const largeFile = initialText.length >= LARGE_FILE_CHARS;
  const langInfo = langById(langId);

  // After Save As the stored filePath changes — follow the new extension.
  useEffect(() => {
    const fromPath = langForExtension(initial?.filePath?.split('.').pop());
    if (fromPath && fromPath.id !== langId) {
      setLangId(fromPath.id);
      setWrap(WRAP_DEFAULT.has(fromPath.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial?.filePath]);

  const produceFile = useCallback(async (variant?: string) => {
    const target = langById(variant) || langInfo;
    const ext = target?.extensions[0] || 'txt';
    const base = (title || (lang === 'zh' ? '未命名' : 'Untitled')).replace(/[^a-zA-Z0-9一-龥]/g, '_').slice(0, 50) || 'document';
    return {
      blob: new Blob([contentRef.current], { type: 'text/plain' }),
      defaultName: `${base}.${ext}`,
      filters: codeSaveFilters(target?.id),
    };
  }, [title, lang, langInfo]);

  // Remote-backed document (opened from the Terminal's file sidebar): Cmd+S
  // writes back to the server through the terminal's live ssh session.
  const remoteMeta = (initial?.settings as any)?.remote as { host: string; path: string } | undefined;
  const saveRemote = useCallback(async (blob: Blob) => {
    if (!remoteMeta) return;
    const { resolveSocketForHost } = await import('@/lib/terminalShim');
    const { writeRemoteFile } = await import('@/lib/remoteFs');
    const socket = await resolveSocketForHost(remoteMeta.host);
    if (!socket) {
      throw new Error(lang === 'zh'
        ? `没有到 ${remoteMeta.host} 的活动终端会话——请先在终端里 ssh 到该服务器（或使用“另存为”保存本地副本）`
        : `no live terminal session to ${remoteMeta.host} — ssh to it in the Terminal first (or use Save As for a local copy)`);
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    await writeRemoteFile(remoteMeta.host, socket, remoteMeta.path, bytes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteMeta?.host, remoteMeta?.path, lang]);

  const {
    dirty, markDirty, saving, saveNotice,
    handleSave, handleSaveAs, showConfirm,
    confirmClose, onConfirmSave, onConfirmDiscard, onConfirmCancel,
  } = useLabDocEditor({
    initial,
    fileContent,
    docType: 'code',
    produceFile,
    onSave,
    saveRemote,
    isActive,
    tabId,
  });

  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => { setNotice(saveNotice); }, [saveNotice]);

  const showFileNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 5000);
  };

  const extensions = useMemo(() => {
    const exts = [
      // Mod-Alt-g opens our own Go to line popover (CM's built-in gotoLine
      // dialog silently fails to render in this setup).
      Prec.high(keymap.of([{
        key: 'Mod-Alt-g',
        run: () => { setGotoOpen(true); return true; },
      }])),
      languageExtension(langId),
      search({ top: true }),
    ];
    if (wrap) exts.push(CMEditorView.lineWrapping);
    return exts;
  }, [langId, wrap]);

  useEffect(() => {
    if (gotoOpen) {
      const line = viewRef.current
        ? viewRef.current.state.doc.lineAt(viewRef.current.state.selection.main.head).number
        : 1;
      setGotoValue(String(line));
      setTimeout(() => {
        gotoInputRef.current?.focus();
        gotoInputRef.current?.select();
      }, 50);
    }
  }, [gotoOpen]);

  const doGoto = () => {
    const view = viewRef.current;
    if (!view) return;
    const m = /^(\d+)(?::(\d+))?$/.exec(gotoValue.trim());
    if (!m) return;
    const lineNo = Math.max(1, Math.min(view.state.doc.lines, parseInt(m[1], 10)));
    const line = view.state.doc.line(lineNo);
    const col = m[2] ? Math.max(0, Math.min(line.length, parseInt(m[2], 10) - 1)) : 0;
    const pos = line.from + col;
    view.dispatch({
      selection: { anchor: pos },
      effects: CMEditorView.scrollIntoView(pos, { y: 'center' }),
    });
    view.focus();
    setGotoOpen(false);
  };

  const handleOpen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const view = viewRef.current;
    if (view) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
    }
    contentRef.current = text;
    const fromName = langForExtension(file.name.split('.').pop());
    if (fromName) {
      setLangId(fromName.id);
      setWrap(WRAP_DEFAULT.has(fromName.id));
    }
    markDirty();
    showFileNotice(lang === 'zh' ? `已导入: ${file.name}` : `Imported: ${file.name}`);
    if (openRef.current) openRef.current.value = '';
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(contentRef.current);
      showFileNotice(lang === 'zh' ? '已复制到剪贴板' : 'Copied to clipboard');
    } catch {
      showFileNotice(lang === 'zh' ? '复制失败' : 'Copy failed');
    }
  };

  const withView = (fn: (view: EditorView) => void) => {
    if (viewRef.current) fn(viewRef.current);
  };

  const onUpdate = useCallback((vu: ViewUpdate) => {
    const pos = vu.state.selection.main.head;
    const line = vu.state.doc.lineAt(pos);
    pendingCursor.current = { line: line.number, col: pos - line.from + 1 };
    if (cursorTimer.current == null) {
      cursorTimer.current = window.setTimeout(() => {
        cursorTimer.current = null;
        setCursor(pendingCursor.current);
      }, 120);
    }
  }, []);
  useEffect(() => () => {
    if (cursorTimer.current != null) window.clearTimeout(cursorTimer.current);
  }, []);

  const handleReturnToMain = () => {
    confirmClose(() => {
      if (initial?.id) returnAndReembed(initial.id);
    });
  };
  const handleClose = () => confirmClose(onClose);

  const lines = contentRef.current ? contentRef.current.split('\n').length : 1;
  const chars = contentRef.current.length;

  return (
    <div className={inline ? 'flex flex-col flex-1 h-full min-h-0' : 'fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4'}>
      {!inline && <div className="absolute inset-0 bg-ink-950/60" onClick={handleClose} />}
      <div className={inline ? 'relative bg-[var(--bg-card)] flex flex-col flex-1 h-full min-h-0' : 'relative bg-[var(--bg-card)] rounded-xl shadow-2xl w-full max-w-5xl h-[92vh] flex flex-col overflow-hidden border border-[var(--border-color)]'}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-color)] shrink-0">
          <h3 className="text-lg font-semibold text-ink-900 truncate" title={remoteMeta ? `${remoteMeta.host}:${remoteMeta.path}` : initial?.filePath || title}>
            {title || (lang === 'zh' ? '代码编辑器' : 'Code Editor')}
            {dirty && <span className="ml-2 text-[var(--warning)]">●</span>}
          </h3>
          {remoteMeta && (
            <span
              className="hidden md:inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded border border-[var(--border-color)] text-[var(--text-muted)] truncate max-w-64"
              title={lang === 'zh'
                ? `远程文件：保存（⌘S）会通过终端的 ssh 会话写回 ${remoteMeta.host}`
                : `Remote file: Save (⌘S) writes back to ${remoteMeta.host} through the terminal's ssh session`}
            >
              <Server className="w-3 h-3 shrink-0" />
              <span className="truncate">{remoteMeta.host}:{remoteMeta.path}</span>
            </span>
          )}
          <div className="flex items-center gap-2 shrink-0">
            <input ref={openRef} type="file" className="hidden" onChange={handleOpen} />
            <button onClick={() => openRef.current?.click()} className="btn-secondary text-xs py-1.5 px-2.5" title={lang === 'zh' ? '打开文件' : 'Open file'}>
              <FolderOpen className="w-3.5 h-3.5" /> {lang === 'zh' ? '打开' : 'Open'}
            </button>
            <button onClick={handleCopy} className="btn-secondary text-xs py-1.5 px-2.5" title={lang === 'zh' ? '复制全部' : 'Copy all'}>
              <Copy className="w-3.5 h-3.5" /> {lang === 'zh' ? '复制' : 'Copy'}
            </button>
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => withView((v) => openSearchPanel(v))}
              className="btn-secondary text-xs py-1.5 px-2.5"
              title={lang === 'zh' ? '查找/替换 (⌘F)' : 'Find / Replace (⌘F)'}
            >
              <Search className="w-3.5 h-3.5" /> {lang === 'zh' ? '查找' : 'Find'}
            </button>
            <span className="relative inline-flex">
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setGotoOpen((o) => !o)}
                className="btn-secondary text-xs py-1.5 px-2.5"
                title={lang === 'zh' ? '跳转到行 (⌘⌥G)' : 'Go to line (⌘⌥G)'}
              >
                <ArrowDownToLine className="w-3.5 h-3.5" /> {lang === 'zh' ? '跳行' : 'Go to'}
              </button>
              {gotoOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setGotoOpen(false)} />
                  <div className="absolute right-0 top-full mt-1 z-50 w-56 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] shadow-xl p-3">
                    <label className="block text-[10px] uppercase tracking-wide text-[var(--text-muted)] mb-1.5">
                      {lang === 'zh' ? '跳转到行（可带 :列）' : 'Go to line (:col optional)'}
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        ref={gotoInputRef}
                        className="input text-xs py-1.5 flex-1 font-mono"
                        placeholder={lang === 'zh' ? '例如 42 或 42:7' : 'e.g. 42 or 42:7'}
                        value={gotoValue}
                        onChange={(e) => setGotoValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') { e.preventDefault(); doGoto(); }
                          if (e.key === 'Escape') { e.preventDefault(); setGotoOpen(false); viewRef.current?.focus(); }
                        }}
                      />
                      <button onClick={doGoto} className="btn-primary text-xs py-1.5 px-3">
                        {lang === 'zh' ? '跳转' : 'Go'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </span>
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => withView((v) => selectNextOccurrence(v))}
              className="btn-secondary text-xs py-1.5 px-2.5 hidden md:inline-flex"
              title={lang === 'zh' ? '选中下一个相同词 (⌘D)：先选中光标处的词，再按一次选中下一处' : 'Select next occurrence (⌘D): first click selects the word at the cursor, next clicks add further matches'}
            >
              ⌘D
            </button>
            <SaveAsSplitButton
              lang={lang}
              disabled={saving}
              onSaveAs={(variant) => handleSaveAs(variant)}
              options={CODE_LANGUAGES.map((l) => ({ id: l.id, label: l.label, ext: l.extensions[0] }))}
              currentId={langId}
            />
            <button onClick={() => handleSave()} disabled={saving || !dirty} className="btn-primary text-xs py-1.5 px-2.5">
              <Save className="w-3.5 h-3.5" /> {lang === 'zh' ? '保存' : 'Save'}
            </button>
            {initial && onDelete && (
              <button onClick={() => onDelete(initial.id)} className="btn-danger text-xs py-1.5 px-2.5" title={lang === 'zh' ? '删除' : 'Delete'}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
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

        <div className="flex-1 overflow-hidden px-3 py-3 flex flex-col min-h-0">
          <div className="flex-1 overflow-auto rounded-lg border border-[var(--border-color)] min-h-0">
            <CodeMirror
              value={initialText}
              height="100%"
              theme={dark ? 'dark' : 'light'}
              extensions={extensions}
              onCreateEditor={(view) => {
                viewRef.current = view;
                // Dev-only hook so the browser test harness can drive the editor.
                if (import.meta.env.DEV) (window as any).__labspindleCmView = view;
              }}
              onChange={(v) => { contentRef.current = v; markDirty(); }}
              onUpdate={onUpdate}
              basicSetup={{
                lineNumbers: true,
                foldGutter: !largeFile,
                autocompletion: !largeFile,
                highlightActiveLine: !largeFile,
                highlightSelectionMatches: !largeFile,
                highlightSpecialChars: !largeFile,
                searchKeymap: true,
                closeBrackets: langId !== 'plaintext',
              }}
            />
          </div>
        </div>

        <div className="px-5 py-2 border-t border-[var(--border-color)] flex items-center justify-between gap-3 shrink-0 bg-[var(--bg-page)] text-xs text-ink-400">
          <span className="truncate">
            {lang === 'zh' ? '行' : 'Ln'} {cursor.line}, {lang === 'zh' ? '列' : 'Col'} {cursor.col}
            <span className="mx-2">·</span>
            {lines.toLocaleString()} {lang === 'zh' ? '行' : 'lines'}
            <span className="mx-2">·</span>
            {chars.toLocaleString()} {lang === 'zh' ? '字符' : 'chars'}
            {largeFile && (
              <span className="ml-2 badge text-[10px] border bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-color)]">
                {lang === 'zh' ? '大文件模式' : 'Large file mode'}
              </span>
            )}
          </span>
          <span className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setWrap((w) => !w)}
              className={`p-1 rounded hover:bg-[var(--bg-elevated)] ${wrap ? 'text-[var(--primary)]' : ''}`}
              title={lang === 'zh' ? '自动换行' : 'Word wrap'}
            >
              <WrapText className="w-3.5 h-3.5" />
            </button>
            <select
              className="input text-xs py-1 px-2 w-48"
              value={langId}
              onChange={(e) => {
                setLangId(e.target.value);
                setWrap(WRAP_DEFAULT.has(e.target.value));
              }}
              title={lang === 'zh' ? '语言 / 格式' : 'Language / format'}
            >
              {CODE_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>{l.label}</option>
              ))}
            </select>
          </span>
        </div>
      </div>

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
