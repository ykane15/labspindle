// =====================================================================
// Terminal file sidebar — browse the LOCAL filesystem (including mounted
// servers under /Volumes) OR a REMOTE server over SSH.
//
// Two view modes: simple list, or a Finder-style details table with
// sortable columns (Name / Date Modified / Size / Kind). Remote mode
// reuses the SSH connection from the toolbar SSH helper or the shell
// integration shim (ControlMaster) — listing via `ssh host ls -la`,
// preview via `ssh host head -c`. Edit-in-place lands with the SFTP
// milestone.
// =====================================================================

import { useState, useEffect, useCallback } from 'react';
import { isTauri } from '@/lib/tauri';
import {
  FolderOpen, FileText, ArrowUp, RotateCw, Eye, EyeOff, Pencil, CornerDownLeft, X, Laptop, Server, List, Table,
} from 'lucide-react';
import {
  joinPath, parentPath, parseLsOutput, remoteQuote,
  kindOf, formatSize, formatDateTime, sshExec, type RemoteEntry,
} from '@/lib/remoteFs';

interface Entry {
  name: string;
  isDir: boolean;
  size: number;
  mtime: number;
}

/** Unified display row for both modes. */
interface Row {
  name: string;
  isDir: boolean;
  size: number;
  dateText: string;
  dateKey: number;
}

interface Preview {
  path: string;
  text: string;
  truncated: boolean;
  size: number;
}

type SortKey = 'name' | 'date' | 'size' | 'kind';

const PREVIEW_MAX = 256 * 1024; // read at most 256 KB for preview
const PREVIEW_TOO_BIG = 8 * 1024 * 1024; // no preview above 8 MB
const VIEW_KEY = 'labspindle_sidebar_view';
const SORT_KEY = 'labspindle_sidebar_sort';

export function FileSidebar({ lang, remote, onInsertPath, onOpenInEditor, onOpenRemoteInEditor, onClose }: {
  lang: 'en' | 'zh';
  /** The terminal's live ssh session (from the shell-integration shim);
   *  the sidebar is a pure follower — no connection UI of its own. */
  remote?: { host: string; socket: string } | null;
  onInsertPath: (path: string) => void;
  onOpenInEditor: (path: string) => void;
  /** Open a remote file in the Code Editor (fetch + save-back over ssh). */
  onOpenRemoteInEditor?: (path: string) => void;
  onClose: () => void;
}) {
  const zh = lang === 'zh';
  const [mode, setMode] = useState<'local' | 'remote'>('local');
  const [viewMode, setViewMode] = useState<'list' | 'details'>(
    () => (localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'details')
  );
  const [sortKey, setSortKey] = useState<SortKey>(() => {
    try {
      return (JSON.parse(localStorage.getItem(SORT_KEY) || '{}').key as SortKey) || 'name';
    } catch { return 'name'; }
  });
  const [sortAsc, setSortAsc] = useState<boolean>(() => {
    try {
      return JSON.parse(localStorage.getItem(SORT_KEY) || '{}').asc !== false;
    } catch { return true; }
  });
  // ---- local state
  const [dir, setDir] = useState<string | null>(null);
  const [dirInput, setDirInput] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [showHidden, setShowHidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  // ---- remote state (follows the terminal's ssh session)
  const [rDir, setRDir] = useState<string | null>(null);
  const [rDirInput, setRDirInput] = useState('');
  const [rEntries, setREntries] = useState<RemoteEntry[]>([]);
  const [rError, setRError] = useState<string | null>(null);
  const [rLoading, setRLoading] = useState(false);
  const [rPreview, setRPreview] = useState<Preview | null>(null);
  const [rPreviewLoading, setRPreviewLoading] = useState(false);

  useEffect(() => { localStorage.setItem(VIEW_KEY, viewMode); }, [viewMode]);
  useEffect(() => {
    localStorage.setItem(SORT_KEY, JSON.stringify({ key: sortKey, asc: sortAsc }));
  }, [sortKey, sortAsc]);

  // ------------------------------------------------------------- local
  const load = useCallback(async (target: string) => {
    if (!isTauri()) {
      setError(zh ? '文件浏览需要在桌面应用中使用。' : 'File browsing requires the desktop app.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { readDir, stat } = await import('@tauri-apps/plugin-fs');
      const items = await readDir(target);
      const list: Entry[] = await Promise.all(
        items
          .filter((e) => e.name !== undefined)
          .map(async (e) => {
            const name = e.name as string;
            const isDir = !!e.isDirectory;
            let size = 0;
            let mtime = 0;
            try {
              const info = await stat(joinPath(target, name));
              size = Number(info.size) || 0;
              mtime = info.mtime ? new Date(info.mtime).getTime() : 0;
            } catch { /* unreadable entry — show without metadata */ }
            return { name, isDir, size, mtime };
          })
      );
      setEntries(list);
      setDir(target);
      setDirInput(target);
      setPreview(null);
    } catch (err: any) {
      setError(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }, [zh]);

  // Initial directory: the user's home.
  useEffect(() => {
    (async () => {
      try {
        const { homeDir } = await import('@tauri-apps/api/path');
        const home = await homeDir();
        void load(home.replace(/\/$/, ''));
      } catch {
        void load('/');
      }
    })();
  }, [load]);

  const goUp = () => {
    if (!dir || dir === '/') return;
    void load(parentPath(dir));
  };

  const openEntry = (name: string, isDir: boolean) => {
    if (!dir) return;
    const full = joinPath(dir, name);
    if (isDir) {
      void load(full);
    } else {
      void showPreview(full);
    }
  };

  const showPreview = async (path: string) => {
    setPreviewLoading(true);
    setPreview(null);
    try {
      const { stat, readFile } = await import('@tauri-apps/plugin-fs');
      const info = await stat(path);
      const size = Number(info.size);
      if (size > PREVIEW_TOO_BIG) {
        setPreview({ path, text: zh ? `文件过大（${(size / 1048576).toFixed(1)} MB），请在编辑器中打开。` : `File too large to preview (${(size / 1048576).toFixed(1)} MB) — open it in an editor instead.`, truncated: false, size });
        return;
      }
      const bytes = await readFile(path);
      const slice = bytes.length > PREVIEW_MAX ? bytes.slice(0, PREVIEW_MAX) : bytes;
      // Reject binary-ish content (NUL bytes in the first chunk)
      const probe = slice.slice(0, 4096);
      if (probe.includes(0)) {
        setPreview({ path, text: zh ? '二进制文件——无法预览。' : 'Binary file — no preview.', truncated: false, size });
        return;
      }
      const text = new TextDecoder('utf-8', { fatal: false }).decode(slice);
      setPreview({ path, text, truncated: bytes.length > PREVIEW_MAX, size });
    } catch (err: any) {
      setPreview({ path, text: (zh ? '读取失败：' : 'Read failed: ') + (err?.message || String(err)), truncated: false, size: 0 });
    } finally {
      setPreviewLoading(false);
    }
  };

  // ------------------------------------------------------------ remote
  const loadRemote = useCallback(async (host: string, socket: string, target: string) => {
    setRLoading(true);
    setRError(null);
    try {
      let r = await sshExec(host, socket, `ls -la --time-style=long-iso -- ${remoteQuote(target)}`);
      if (r.code !== 0) {
        // BSD ls (no --time-style) fallback
        r = await sshExec(host, socket, `ls -la -- ${remoteQuote(target)}`);
      }
      if (r.code !== 0) {
        setRError(r.stderr.trim() || r.stdout.trim() || 'ls failed');
        return;
      }
      setREntries(parseLsOutput(r.stdout));
      setRDir(target);
      setRDirInput(target);
      setRPreview(null);
    } catch (err: any) {
      setRError(err?.message || String(err));
    } finally {
      setRLoading(false);
    }
  }, []);

  // Follow the terminal's ssh session: connected -> show the server's home;
  // disconnected -> back to local files. No connect UI of our own.
  useEffect(() => {
    if (remote) {
      setMode('remote');
      (async () => {
        setRLoading(true);
        setRError(null);
        try {
          const r = await sshExec(remote.host, remote.socket, 'echo $HOME');
          if (r.code !== 0) {
            setRError(
              zh
                ? '无法通过当前会话浏览该服务器（连接可能已断开）。'
                : 'Cannot browse this server through the current session (it may have ended).'
            );
            return;
          }
          const home = r.stdout.trim().split('\n').pop()?.trim() || '/';
          await loadRemote(remote.host, remote.socket, home);
        } finally {
          setRLoading(false);
        }
      })();
    } else {
      // terminal session ended -> drop the remote view entirely
      setMode('local');
      setRDir(null);
      setRDirInput('');
      setREntries([]);
      setRError(null);
      setRPreview(null);
    }
  }, [remote, zh, loadRemote]);

  const goUpRemote = () => {
    if (!remote || !rDir || rDir === '/') return;
    void loadRemote(remote.host, remote.socket, parentPath(rDir));
  };

  const openRemoteEntry = (name: string, isDir: boolean) => {
    if (!remote || !rDir) return;
    const full = joinPath(rDir, name);
    if (isDir) {
      void loadRemote(remote.host, remote.socket, full);
    } else {
      void showRemotePreview(full);
    }
  };

  const showRemotePreview = async (path: string) => {
    if (!remote) return;
    setRPreviewLoading(true);
    setRPreview(null);
    try {
      const r = await sshExec(remote.host, remote.socket, `head -c ${PREVIEW_MAX + 1} -- ${remoteQuote(path)}`);
      if (r.code !== 0) {
        setRPreview({ path, text: (zh ? '读取失败：' : 'Read failed: ') + (r.stderr.trim() || r.stdout.trim()), truncated: false, size: 0 });
        return;
      }
      const out = r.stdout;
      const truncated = out.length > PREVIEW_MAX;
      const text = truncated ? out.slice(0, PREVIEW_MAX) : out;
      if (text.slice(0, 4096).includes('\0')) {
        setRPreview({ path, text: zh ? '二进制文件——无法预览。' : 'Binary file — no preview.', truncated: false, size: 0 });
        return;
      }
      setRPreview({ path, text, truncated, size: 0 });
    } catch (err: any) {
      setRPreview({ path, text: (zh ? '读取失败：' : 'Read failed: ') + (err?.message || String(err)), truncated: false, size: 0 });
    } finally {
      setRPreviewLoading(false);
    }
  };

  // ------------------------------------------------------------- rows
  const isRemote = mode === 'remote';
  const visible = showHidden ? entries : entries.filter((e) => !e.name.startsWith('.'));
  const rVisible = showHidden ? rEntries : rEntries.filter((e) => !e.name.startsWith('.'));
  const rows: Row[] = isRemote
    ? rVisible.map((e) => ({ name: e.name, isDir: e.isDir, size: e.size, dateText: e.mtimeText, dateKey: e.mtimeKey }))
    : visible.map((e) => ({ name: e.name, isDir: e.isDir, size: e.size, dateText: formatDateTime(e.mtime), dateKey: e.mtime }));

  const sortDir = sortAsc ? 1 : -1;
  rows.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    let c = 0;
    if (sortKey === 'name') c = a.name.localeCompare(b.name);
    else if (sortKey === 'size') c = a.size - b.size;
    else if (sortKey === 'date') c = a.dateKey - b.dateKey;
    else c = kindOf(a.name, a.isDir, zh).localeCompare(kindOf(b.name, b.isDir, zh));
    return c * sortDir || a.name.localeCompare(b.name);
  });

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const sortArrow = (key: SortKey) => (key === sortKey ? (sortAsc ? ' ↑' : ' ↓') : '');

  const openRow = (row: Row) => {
    if (isRemote) openRemoteEntry(row.name, row.isDir);
    else openEntry(row.name, row.isDir);
  };

  const loadingNow = isRemote ? rLoading : loading;
  const errorNow = isRemote ? rError : error;
  const previewNow = isRemote ? rPreview : preview;
  const previewLoadingNow = isRemote ? rPreviewLoading : previewLoading;

  return (
    <div className="h-full w-full bg-[var(--bg-card)] flex flex-col min-h-0">
      {/* header */}
      <div className="px-2 py-1.5 border-b border-[var(--border-color)] flex items-center gap-1">
        <button
          onClick={() => setMode(isRemote ? 'local' : 'remote')}
          className={`btn-ghost text-xs p-1 ${isRemote ? 'text-[var(--primary)]' : ''}`}
          title={isRemote ? (zh ? '切换到本地文件' : 'Switch to local files') : (zh ? '切换到远程服务器文件' : 'Switch to remote server files')}
        >
          {isRemote ? <Server className="w-3.5 h-3.5" /> : <Laptop className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={() => setViewMode(viewMode === 'details' ? 'list' : 'details')}
          className={`btn-ghost text-xs p-1 ${viewMode === 'details' ? 'text-[var(--primary)]' : ''}`}
          title={viewMode === 'details' ? (zh ? '切换为简单列表' : 'Switch to simple list') : (zh ? '切换为详细信息（名称/日期/大小/类型）' : 'Switch to details (Name/Date/Size/Kind)')}
        >
          {viewMode === 'details' ? <Table className="w-3.5 h-3.5" /> : <List className="w-3.5 h-3.5" />}
        </button>
        <button onClick={isRemote ? goUpRemote : goUp} className="btn-ghost text-xs p-1" title={zh ? '上一级' : 'Up one level'}>
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => (isRemote ? remote && rDir && void loadRemote(remote.host, remote.socket, rDir) : dir && void load(dir))}
          className="btn-ghost text-xs p-1"
          title={zh ? '刷新' : 'Refresh'}
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => setShowHidden((s) => !s)}
          className={`btn-ghost text-xs p-1 ${showHidden ? 'text-[var(--primary)]' : ''}`}
          title={zh ? '显示/隐藏以点开头的文件' : 'Show/hide dotfiles'}
        >
          {showHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        </button>
        <input
          className="input flex-1 text-[11px] py-1 px-2 font-mono min-w-0"
          value={isRemote ? rDirInput : dirInput}
          onChange={(e) => (isRemote ? setRDirInput(e.target.value) : setDirInput(e.target.value))}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            if (isRemote) {
              if (remote && rDirInput.trim()) void loadRemote(remote.host, remote.socket, rDirInput.trim());
            } else if (dirInput.trim()) {
              void load(dirInput.trim());
            }
          }}
          placeholder={isRemote ? (zh ? '远程路径' : '/remote/path') : '/path/to/folder'}
          spellCheck={false}
        />
        <button onClick={onClose} className="btn-ghost text-xs p-1" title={zh ? '关闭' : 'Close'}>
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* remote session status (read-only — follows the terminal) */}
      {isRemote && (
        <div className="px-3 py-1.5 border-b border-[var(--border-color)] flex items-center gap-1.5">
          <span
            className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: remote ? 'var(--cat-emerald)' : 'var(--text-muted)' }}
          />
          <span className="text-[11px] font-mono text-[var(--text-primary)] truncate">
            {remote ? remote.host : (zh ? '未连接' : 'not connected')}
          </span>
          <span className="text-[10px] text-[var(--text-muted)] truncate ml-auto">
            {zh ? '跟随终端会话' : 'follows the terminal session'}
          </span>
        </div>
      )}

      {errorNow && (
        <div className="px-3 py-2 text-xs text-[var(--danger)] border-b border-[var(--border-color)]">
          {errorNow}
        </div>
      )}

      {/* column header (details view) */}
      {viewMode === 'details' && rows.length > 0 && (
        <div
          className="grid items-center gap-1 px-3 py-1 border-b border-[var(--border-color)] text-[10px] font-semibold text-[var(--text-muted)] select-none"
          style={{ gridTemplateColumns: 'minmax(0,1fr) 100px 52px 62px' }}
        >
          <button onClick={() => toggleSort('name')} className="text-left hover:text-[var(--text-primary)]" title={zh ? '按名称排序' : 'Sort by name'}>
            {zh ? '名称' : 'Name'}{sortArrow('name')}
          </button>
          <button onClick={() => toggleSort('date')} className="text-left hover:text-[var(--text-primary)]" title={zh ? '按修改日期排序' : 'Sort by date modified'}>
            {zh ? '修改日期' : 'Date Modified'}{sortArrow('date')}
          </button>
          <button onClick={() => toggleSort('size')} className="text-right hover:text-[var(--text-primary)]" title={zh ? '按大小排序' : 'Sort by size'}>
            {zh ? '大小' : 'Size'}{sortArrow('size')}
          </button>
          <button onClick={() => toggleSort('kind')} className="text-left hover:text-[var(--text-primary)]" title={zh ? '按类型排序' : 'Sort by kind'}>
            {zh ? '类型' : 'Kind'}{sortArrow('kind')}
          </button>
        </div>
      )}

      {/* listing */}
      <div className="flex-1 min-h-0 overflow-auto py-1">
        {isRemote && !remote && !rLoading ? (
          <p className="text-xs text-[var(--text-muted)] px-3 py-2">
            {zh
              ? '没有服务器会话。在终端里 ssh 到服务器后，这里会自动显示其文件；退出 ssh 后自动断开。'
              : 'No server session. Run ssh in the terminal and this panel shows its files automatically; exiting ssh disconnects it.'}
          </p>
        ) : loadingNow ? (
          <p className="text-xs text-[var(--text-muted)] px-3 py-2">{zh ? '加载中…' : 'Loading…'}</p>
        ) : rows.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] px-3 py-2">{zh ? '（空目录）' : '(empty folder)'}</p>
        ) : viewMode === 'details' ? (
          rows.map((row) => (
            <button
              key={row.name}
              onClick={() => openRow(row)}
              className="w-full grid items-center gap-1 px-3 py-1 text-left text-xs hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]"
              style={{ gridTemplateColumns: 'minmax(0,1fr) 100px 52px 62px' }}
              title={row.name}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                {row.isDir ? (
                  <FolderOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--cat-blue)' }} />
                ) : (
                  <FileText className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                )}
                <span className="truncate">{row.name}</span>
              </span>
              <span className="text-[10px] text-[var(--text-muted)] truncate">{row.dateText}</span>
              <span className="text-[10px] text-[var(--text-muted)] text-right">{formatSize(row.size, row.isDir)}</span>
              <span className="text-[10px] text-[var(--text-muted)] truncate">{kindOf(row.name, row.isDir, zh)}</span>
            </button>
          ))
        ) : (
          rows.map((row) => (
            <button
              key={row.name}
              onClick={() => openRow(row)}
              className="w-full flex items-center gap-2 px-3 py-1 text-left text-xs hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]"
              title={row.name}
            >
              {row.isDir ? (
                <FolderOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--cat-blue)' }} />
              ) : (
                <FileText className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
              )}
              <span className="truncate">{row.name}</span>
            </button>
          ))
        )}
      </div>

      {/* preview + actions */}
      {(previewNow || previewLoadingNow) && (
        <div className="border-t border-[var(--border-color)] max-h-64 flex flex-col shrink-0">
          <div className="px-3 py-1.5 flex items-center gap-2 border-b border-[var(--border-color)]">
            <span className="flex-1 text-[11px] font-medium text-[var(--text-primary)] truncate" title={previewNow?.path}>
              {previewNow?.path.split('/').pop()}
            </span>
            {previewNow && (
              <>
                <button
                  onClick={() => onInsertPath(previewNow.path)}
                  className="btn-ghost text-[11px] py-0.5 px-1.5"
                  title={zh ? '把路径输入到终端' : 'Insert path into the terminal'}
                >
                  <CornerDownLeft className="w-3 h-3" />
                </button>
                {(!isRemote || onOpenRemoteInEditor) && (
                  <button
                    onClick={() => (isRemote ? onOpenRemoteInEditor?.(previewNow.path) : onOpenInEditor(previewNow.path))}
                    className="btn-ghost text-[11px] py-0.5 px-1.5"
                    style={{ color: 'var(--primary)' }}
                    title={isRemote
                      ? (zh ? '在代码编辑器中打开（通过 ssh 读取，保存时写回服务器）' : 'Open in the Code Editor (read over ssh, Save writes back to the server)')
                      : (zh ? '在编辑器中打开' : 'Open in editor')}
                  >
                    <Pencil className="w-3 h-3" /> {zh ? '编辑' : 'Edit'}
                  </button>
                )}
              </>
            )}
          </div>
          <div className="flex-1 overflow-auto px-3 py-2">
            {previewLoadingNow ? (
              <p className="text-xs text-[var(--text-muted)]">{zh ? '读取中…' : 'Reading…'}</p>
            ) : (
              <>
                <pre className="text-[11px] font-mono whitespace-pre-wrap break-all text-[var(--text-secondary)]">
                  {previewNow?.text}
                </pre>
                {previewNow?.truncated && (
                  <p className="text-[10px] text-[var(--text-muted)] mt-1">
                    {zh ? '（仅显示前 256 KB）' : '(first 256 KB only)'}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
