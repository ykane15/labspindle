// =====================================================================
// BoxOffice — Terminal (xterm.js + real PTY, tabbed sessions)
//
// Multiple independent interactive zsh sessions in tabs (＋ button), each
// a genuine PTY via macOS' built-in `script(1)` wrapping `zsh -l -i`:
// ssh, vim, top, less, conda, Kimi CLI all work. Sessions stay alive when
// you switch tabs. Tabs can be SPLIT into side-by-side or stacked panes
// (each pane is its own session).
//
//   · Real Ctrl+C / Ctrl+Z / Ctrl+D semantics (PTY signals, job control)
//   · Bracketed paste: pasted multi-line text never auto-executes
//   · True Color (24-bit): TERM=xterm-256color + COLORTERM=truecolor
//   · GPU rendering via the WebGL addon (auto-fallback to canvas)
//   · SSH connect helper with host suggestions and X11 forwarding
//     (auto-starts XQuartz when available)
//   · Palette follows the app theme (light/sepia/dark/midnight/forest),
//     switching ANSI colors by background luminance
//   · In-buffer search (Cmd/Ctrl+F) with match highlighting + count
//   · Paste history: last 20 pastes, re-insertable from the toolbar
//   · File sidebar: browse folders (incl. mounted servers under /Volumes),
//     preview files, insert paths, open files in the BoxOffice editors
//   · Snippet library, font sizing, copy, clear, per-tab Restart/Kill
//
// Limits: PTY size is fixed at session start (Restart after resizing);
// commands run as your user, exactly like macOS Terminal.
// =====================================================================

import { useState, useRef, useEffect, useCallback } from 'react';
import type { Child } from '@tauri-apps/plugin-shell';
import { isTauri } from '@/lib/tauri';
import { ensureTerminalShim } from '@/lib/terminalShim';
import { useStore } from '@/stores';
import '@/vendor/xterm.min.js';
import '@/vendor/xterm.min.css';
import '@/vendor/xterm-addon-fit.min.js';
import '@/vendor/xterm-addon-search.min.js';
import '@/vendor/xterm-addon-webgl.min.js';
import { FileSidebar } from './FileSidebar';
import { SshConnect } from './SshConnect';
import {
  Trash2, Plus, Play, Pencil, X, BookMarked, Eraser, Square, TerminalSquare, Copy, RotateCw, FolderTree,
  Search, ClipboardList, ChevronUp, ChevronDown, Columns2, Rows2, Network,
} from 'lucide-react';

const SNIPPETS_KEY = 'labspindle_terminal_snippets';
const FONT_KEY = 'labspindle_terminal_fontsize';
const SIDEBAR_W_KEY = 'labspindle_terminal_sidebar_w';
const FILES_OPEN_KEY = 'labspindle_terminal_files_open';

interface Snippet { id: string; name: string; command: string }

interface TermSession {
  id: string;
  n: number;
  term: any;
  fit: any;
  search: any;
  child: Child | null;
  alive: boolean;
  opened: boolean;
  starting: boolean;
  /** Imperative DOM node OWNED BY THE SESSION (not by React). The xterm
   *  element is opened inside it once; when the panel unmounts, React's
   *  containers go away but this node (and the live shell) survives and is
   *  re-attached on the next mount. */
  hostEl?: HTMLDivElement | null;
}

interface TermTab {
  id: string;
  direction: 'row' | 'column';
  paneIds: string[];
}

// Module-level registry: sessions, tab layouts and focus survive the panel
// unmounting. Leaving BoxOffice (Dashboard, Literature, …) must NOT kill
// shells or ssh sessions — the VS Code behavior. Entries die only via the
// explicit Kill/close buttons or when the app quits.
const gTerm = {
  sessions: new Map<string, TermSession>(),
  tabs: [] as TermTab[],
  activeTabId: null as string | null,
  paneSel: {} as Record<string, string>,
  activeId: null as string | null,
  counter: 0,
  pasteHistory: [] as string[],
};

// The ssh-record sweep runs ONCE per app run: at startup, a leftover record
// from a previous run means an orphaned ControlMaster worth killing. While
// the app runs, the record is LIVE state — re-activating the terminal tab
// must never treat it as stale (that was the auto-disconnect bug: every
// return to the terminal tab ran `ssh -O exit` on the live connection).
let sshRecordSwept = false;

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const XTerm = (): any => (globalThis as any).Terminal;
const FitAddonNS = (): any => (globalThis as any).FitAddon;
const SearchAddonNS = (): any => (globalThis as any).SearchAddon;
const WebglAddonNS = (): any => (globalThis as any).WebglAddon;

// ------------------------------------------------------------ theme sync
// The terminal palette follows the app theme: background/foreground/cursor
// come from the active CSS variables; the ANSI set switches between a
// dark-background and a light-background variant by background luminance.

const ANSI_DARK = {
  black: '#4c4c4c', red: '#e05561', green: '#8cc265', yellow: '#d8b26e',
  blue: '#4aa5f0', magenta: '#c162de', cyan: '#42b3c2', white: '#d6d6d6',
  brightBlack: '#888888', brightRed: '#ff616e', brightGreen: '#a6e22e', brightYellow: '#ffd479',
  brightBlue: '#6cb6ff', brightMagenta: '#d88fff', brightCyan: '#6adaf0', brightWhite: '#ffffff',
};

const ANSI_LIGHT = {
  black: '#334155', red: '#dc2626', green: '#047857', yellow: '#92400e',
  blue: '#0369a1', magenta: '#a21caf', cyan: '#0e7490', white: '#94a3b8',
  brightBlack: '#64748b', brightRed: '#ef4444', brightGreen: '#059669', brightYellow: '#b45309',
  brightBlue: '#0284c7', brightMagenta: '#c026d3', brightCyan: '#0891b2', brightWhite: '#1e293b',
};

function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function parseHex(color: string): [number, number, number] | null {
  const m = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function withAlpha(color: string, alpha: number): string {
  const rgb = parseHex(color);
  if (!rgb) return color;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function isLightBackground(color: string): boolean {
  const rgb = parseHex(color);
  if (!rgb) return false;
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 > 0.55;
}

function currentTermTheme(): Record<string, string> {
  const bg = cssVar('--bg-page', '#101418');
  const fg = cssVar('--text-primary', '#d7dde4');
  const primary = cssVar('--primary', '#8be9fd');
  return {
    background: bg,
    foreground: fg,
    cursor: primary,
    cursorAccent: bg,
    selectionBackground: withAlpha(primary, 0.35),
    ...(isLightBackground(bg) ? ANSI_LIGHT : ANSI_DARK),
  };
}

/** Highlight colors for search matches, derived from the active theme. */
function searchDecorations() {
  const warning = cssVar('--warning', '#d8b26e');
  const primary = cssVar('--primary', '#8be9fd');
  return {
    matchBackground: withAlpha(warning, 0.35),
    matchOverviewRuler: warning,
    activeMatchBackground: withAlpha(primary, 0.55),
    activeMatchColorOverviewRuler: primary,
  };
}

export function TerminalPanel({ lang, active = true }: { lang: 'en' | 'zh'; active?: boolean }) {
  const zh = lang === 'zh';
  // Tabs are layouts: each holds 1..N panes (sessions) in a row or column.
  // Initial state comes from the module-level registry so a remount (after
  // leaving BoxOffice) restores the exact previous workspace.
  const [tabs, setTabs] = useState<TermTab[]>(gTerm.tabs);
  const [activeTabId, setActiveTabId] = useState<string | null>(gTerm.activeTabId);
  const [paneSel, setPaneSel] = useState<Record<string, string>>(gTerm.paneSel); // tabId -> focused session id
  const [, setTick] = useState(0); // re-render when a session's alive flag flips
  const bumpTick = () => setTick((v) => v + 1);
  const [snippets, setSnippets] = useState<Snippet[]>(() => loadJSON(SNIPPETS_KEY, []));
  const [showSnippets, setShowSnippets] = useState(false);
  const [showFiles, setShowFiles] = useState(() => localStorage.getItem(FILES_OPEN_KEY) === '1');
  useEffect(() => {
    localStorage.setItem(FILES_OPEN_KEY, showFiles ? '1' : '0');
  }, [showFiles]);
  const [snippetForm, setSnippetForm] = useState<{ id: string | null; name: string; command: string } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [pasteHistory, setPasteHistory] = useState<string[]>(gTerm.pasteHistory);
  const [showPasteHistory, setShowPasteHistory] = useState(false);
  const [showSsh, setShowSsh] = useState(false);
  const [remote, setRemote] = useState<{ host: string; socket: string } | null>(null);
  const remoteRef = useRef<{ host: string; socket: string } | null>(null);
  useEffect(() => { remoteRef.current = remote; }, [remote]);

  const wrapRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const sessionsRef = useRef<Map<string, TermSession>>(gTerm.sessions);
  const [activeId, setActiveId] = useState<string | null>(gTerm.activeId); // focused pane's session id
  const activeIdRef = useRef<string | null>(null);
  const tabsRef = useRef(tabs);
  const activeTabIdRef = useRef<string | null>(null);
  const paneSelRef = useRef(paneSel);
  const createSessionRef = useRef<() => void>(() => {});
  const searchInputRef = useRef<HTMLInputElement>(null);
  const openSearchRef = useRef<() => void>(() => {});
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const n = parseInt(localStorage.getItem(SIDEBAR_W_KEY) || '320', 10);
    return Number.isFinite(n) ? Math.min(640, Math.max(200, n)) : 320;
  });
  const sidebarWidthRef = useRef(sidebarWidth);
  useEffect(() => { sidebarWidthRef.current = sidebarWidth; }, [sidebarWidth]);

  /** Drag the divider: resize live; release past the narrow threshold collapses
   *  (restoring the pre-drag width so collapsing never changes the saved size). */
  const startSidebarDrag = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const root = rootRef.current;
    if (!root) return;
    const left = root.getBoundingClientRect().left;
    const startWidth = sidebarWidthRef.current;
    const onMove = (ev: MouseEvent) => {
      const w = ev.clientX - left;
      // Only live-resize at or above the minimum — below it we keep the last
      // width so a collapse-drag doesn't clobber the persisted size.
      if (w >= 200) setSidebarWidth(Math.min(640, w));
    };
    const onUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      const w = ev.clientX - left;
      if (w < 140) {
        setSidebarWidth(startWidth); // collapse, not resize
        setShowFiles(false);
      } else {
        const clamped = Math.min(640, Math.max(200, w));
        setSidebarWidth(clamped);
        localStorage.setItem(SIDEBAR_W_KEY, String(clamped));
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, []);

  useEffect(() => { activeIdRef.current = activeId; }, [activeId]);
  useEffect(() => { tabsRef.current = tabs; }, [tabs]);
  useEffect(() => { activeTabIdRef.current = activeTabId; }, [activeTabId]);
  useEffect(() => { paneSelRef.current = paneSel; }, [paneSel]);

  // Write-through to the module registry so a remount restores everything.
  useEffect(() => { gTerm.tabs = tabs; }, [tabs]);
  useEffect(() => { gTerm.activeTabId = activeTabId; }, [activeTabId]);
  useEffect(() => { gTerm.paneSel = paneSel; }, [paneSel]);
  useEffect(() => { gTerm.activeId = activeId; }, [activeId]);
  useEffect(() => { gTerm.pasteHistory = pasteHistory; }, [pasteHistory]);

  const getActive = (): TermSession | null =>
    activeId ? sessionsRef.current.get(activeId) || null : null;

  // ------------------------------------------------------------- sessions
  const killTree = useCallback(async (child: Child | null) => {
    if (!child) return;
    try {
      if (child.pid && isTauri()) {
        try {
          const { Command } = await import('@tauri-apps/plugin-shell');
          await Command.create('/bin/zsh', ['-c', `pkill -TERM -P ${child.pid} 2>/dev/null; exit 0`]).execute();
        } catch { /* best effort */ }
      }
      await child.kill();
    } catch { /* already gone */ }
  }, []);

  const spawnSession = useCallback(async (s: TermSession) => {
    if (s.alive || s.starting || !s.opened) return;
    if (!isTauri()) {
      s.term.write('\x1b[31m' + (zh ? '终端需要在桌面应用中使用。' : 'The terminal requires the desktop app.') + '\x1b[0m\r\n');
      return;
    }
    s.starting = true;
    try {
      try { s.fit.fit(); } catch { /* ignore */ }
      const rows = s.term.rows || 24;
      const cols = s.term.cols || 80;
      const { Command } = await import('@tauri-apps/plugin-shell');
      // Shell integration: our zsh runs with a ZDOTDIR shim that sources the
      // user's real config and wraps `ssh` (shared connection + host
      // recording for the sidebar's remote follow).
      const shim = await ensureTerminalShim();
      const env: Record<string, string> = { TERM: 'xterm-256color', COLORTERM: 'truecolor' };
      if (shim) {
        env.ZDOTDIR = shim.zdotdir;
        const origZdotdir = (globalThis as any).process?.env?.ZDOTDIR;
        if (origZdotdir) env.LABSPINDLE_USER_ZDOTDIR = origZdotdir;
      }
      // encoding:'raw' streams output as it arrives (default text mode is
      // line-buffered, which hides the prompt and keystroke echo).
      // TERM/COLORTERM enable 256-color + 24-bit true color output.
      const command = Command.create('/usr/bin/script', [
        '-q', '/dev/null',
        '/bin/zsh', '-c',
        `stty rows ${rows} cols ${cols} 2>/dev/null; exec /bin/zsh -l -i`,
      ], { encoding: 'raw', env });
      // Scrollback-preserving clear: macOS `clear` emits ESC[3J (erase
      // scrollback) + ESC[H ESC[2J (erase screen). We drop ED3 and turn
      // "home + erase" into "push the screen into scrollback" (Terminal.app
      // behavior) — but only on the normal buffer (full-screen apps in the
      // alternate buffer keep their semantics).
      let carry: number[] = [];
      const H2J = [0x1b, 0x5b, 0x48, 0x1b, 0x5b, 0x32, 0x4a]; // ESC[H ESC[2J
      const E3J = [0x1b, 0x5b, 0x33, 0x4a]; // ESC[3J
      const ALT_MARKERS = ['?1049h', '?1047h', '?1048h'];
      let filterErrorShown = false;
      const filterClearSequences = (input: any): Uint8Array => {
        // the plugin's "raw" chunks arrive as plain number arrays, not
        // Uint8Array — normalize first (TextDecoder.decode requires a
        // BufferSource and throws a bare "Type error" otherwise)
        const chunk: Uint8Array = input instanceof Uint8Array ? input : new Uint8Array(input);
        const bytes = carry.length ? new Uint8Array([...carry, ...chunk]) : chunk;
        carry = [];
        // mode-switch chunks pass through untouched
        let altSwitch = false;
        try {
          const chunkText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
          altSwitch = ALT_MARKERS.some((m) => chunkText.includes(m));
        } catch { /* no alt detection for this chunk */ }
        let inAlt = false;
        try { inAlt = s.term.buffer.active.type === 'alternate'; } catch { /* ignore */ }
        const pushSeq: number[] = [];
        if (!altSwitch && !inAlt) {
          const r = s.term.rows || 24;
          const push = `\x1b[${r};1H${'\n'.repeat(r)}\x1b[H`;
          for (let i = 0; i < push.length; i++) pushSeq.push(push.charCodeAt(i));
        }
        const matchAt = (pat: number[], i: number) => pat.every((b, j) => bytes[i + j] === b);
        const out: number[] = [];
        for (let i = 0; i < bytes.length; i++) {
          if (bytes[i] === 0x1b) {
            const remaining = bytes.length - i;
            if (remaining >= E3J.length && matchAt(E3J, i)) {
              i += E3J.length - 1;
              continue;
            }
            if (remaining >= H2J.length && matchAt(H2J, i)) {
              if (pushSeq.length) {
                out.push(...pushSeq);
              } else {
                out.push(...H2J);
              }
              i += H2J.length - 1;
              continue;
            }
            if (remaining < H2J.length) {
              // possible partial sequence at the chunk edge — carry it
              carry = Array.from(bytes.slice(i));
              break;
            }
          }
          out.push(bytes[i]);
        }
        return new Uint8Array(out);
      };
      const writeFiltered = (input: any) => {
        const chunk: Uint8Array = input instanceof Uint8Array ? input : new Uint8Array(input);
        try {
          s.term.write(filterClearSequences(chunk));
        } catch (err: any) {
          if (!filterErrorShown) {
            filterErrorShown = true;
            s.term.write(`\x1b[31m[clear-filter disabled: ${err?.message || err}]\x1b[0m\r\n`);
          }
          s.term.write(chunk);
        }
      };
      command.stdout.on('data', writeFiltered);
      command.stderr.on('data', writeFiltered);
      command.on('error', (e: string) => {
        s.term.write(`\x1b[31merror: ${e}\x1b[0m\r\n`);
      });
      command.on('close', () => {
        s.child = null;
        s.alive = false;
        bumpTick();
        s.term.write(
          `\r\n\x1b[2m${zh ? '[会话已结束 — 点击“重启”开始新会话]' : '[session ended — press Restart to begin a new one]'}\x1b[0m\r\n`
        );
      });
      const child = await command.spawn();
      s.child = child;
      s.alive = true;
      bumpTick();
    } catch (err: any) {
      s.term.write(`\x1b[31merror: ${err?.message || String(err)}\x1b[0m\r\n`);
    } finally {
      s.starting = false;
    }
  }, [zh]);

  /** Create a session (xterm + addons) without attaching it to any tab. */
  const createSessionObj = useCallback((): TermSession | null => {
    const TerminalCtor = XTerm();
    const fitCtor = FitAddonNS()?.FitAddon;
    if (!TerminalCtor || !fitCtor) return null;
    gTerm.counter += 1;
    const id = `term-${Date.now()}-${gTerm.counter}`;
    const term = new TerminalCtor({
      cursorBlink: true,
      convertEol: false,
      scrollback: 10000,
      fontSize: (() => {
        const n = parseInt(localStorage.getItem(FONT_KEY) || '13', 10);
        return Number.isFinite(n) ? Math.min(22, Math.max(10, n)) : 13;
      })(),
      fontFamily: 'Menlo, Monaco, "SF Mono", "Courier New", monospace',
      theme: currentTermTheme(),
      allowProposedApi: true,
    });
    const fit = new fitCtor();
    term.loadAddon(fit);
    // GPU rendering: WebGL, with automatic fallback to the canvas renderer
    // if construction fails or the GL context is ever lost.
    const WebglCtor = WebglAddonNS()?.WebglAddon;
    if (WebglCtor) {
      try {
        const webgl = new WebglCtor();
        term.loadAddon(webgl);
        webgl.onContextLoss(() => { try { webgl.dispose(); } catch { /* ignore */ } });
        if (import.meta.env.DEV) (window as any).__labspindleTermWebgl = true;
      } catch {
        if (import.meta.env.DEV) (window as any).__labspindleTermWebgl = false;
      }
    }
    // In-buffer search (Cmd/Ctrl+F). onDidChangeResults reports the total
    // match count whenever decorations are refreshed.
    const SearchCtor = SearchAddonNS()?.SearchAddon;
    const search = SearchCtor ? new SearchCtor() : null;
    if (search) {
      term.loadAddon(search);
      search.onDidChangeResults((e: any) => {
        if (activeIdRef.current === id) {
          setMatchCount(typeof e?.resultCount === 'number' ? e.resultCount : null);
        }
      });
    }
    term.attachCustomKeyEventHandler((ev: KeyboardEvent) => {
      if (ev.type === 'keydown' && (ev.metaKey || ev.ctrlKey) && !ev.shiftKey && !ev.altKey
        && (ev.key === 'f' || ev.key === 'F')) {
        ev.preventDefault();
        openSearchRef.current();
        return false;
      }
      return true;
    });
    const session: TermSession = { id, n: gTerm.counter, term, fit, search, child: null, alive: false, opened: false, starting: false };
    sessionsRef.current.set(id, session);
    term.onData((data: string) => {
      if (session.child && session.alive) void session.child.write(data);
    });
    return session;
  }, []);

  /** New tab with a single pane. */
  const createSession = useCallback(() => {
    const s = createSessionObj();
    if (!s) return;
    const tabId = `tab-${s.id}`;
    setTabs((tl) => [...tl, { id: tabId, direction: 'row', paneIds: [s.id] }]);
    setPaneSel((m) => ({ ...m, [tabId]: s.id }));
    setActiveTabId(tabId);
    setActiveId(s.id);
  }, [createSessionObj]);
  createSessionRef.current = createSession;

  /** Split the active tab: add a new pane in the given direction. */
  const splitActive = useCallback((direction: 'row' | 'column') => {
    const tabId = activeTabIdRef.current;
    if (!tabId) return;
    const s = createSessionObj();
    if (!s) return;
    setTabs((tl) => tl.map((t) => (t.id === tabId ? { ...t, direction, paneIds: [...t.paneIds, s.id] } : t)));
    setPaneSel((m) => ({ ...m, [tabId]: s.id }));
    setActiveId(s.id);
  }, [createSessionObj]);

  /** Record a paste (capture-phase DOM listener on each terminal container). */
  const recordPaste = useCallback((text: string) => {
    setPasteHistory((h) => (h[0] === text ? h : [text, ...h].slice(0, 20)));
  }, []);

  /** Callback ref: each pane's container div. The session's own hostEl is
   *  (re)parented into it; xterm opens + the shell spawns only once, on the
   *  first attach. Later attaches (remount after leaving BoxOffice) just
   *  re-fit and force a full redraw. */
  const attachContainer = useCallback((id: string, el: HTMLDivElement | null) => {
    const s = sessionsRef.current.get(id);
    if (!s || !el) return;
    if (!s.hostEl) {
      const host = document.createElement('div');
      host.style.width = '100%';
      host.style.height = '100%';
      host.style.minHeight = '0';
      // Observe pastes for the history (xterm handles the paste itself).
      host.addEventListener('paste', (e) => {
        const text = e.clipboardData?.getData('text/plain');
        if (text) recordPaste(text);
      }, true);
      s.hostEl = host;
    }
    if (s.hostEl.parentElement !== el) el.appendChild(s.hostEl);
    if (!s.opened) {
      s.opened = true;
      s.term.open(s.hostEl);
      requestAnimationFrame(() => {
        try { s.fit.fit(); } catch { /* hidden */ }
      });
      s.term.write(`\x1b[2minteractive zsh (PTY)\x1b[0m\r\n`);
      void spawnSession(s);
      if (import.meta.env.DEV) (window as any).__labspindleTerm = s.term;
      return;
    }
    // Re-attach after unmount: the renderer does not repaint on its own when
    // its element returns to the DOM — re-fit and force a full redraw.
    requestAnimationFrame(() => {
      try { s.fit.fit(); } catch { /* ignore */ }
      try { s.term.refresh(0, s.term.rows - 1); } catch { /* ignore */ }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spawnSession, zh]);

  const activateTab = useCallback((tabId: string) => {
    setActiveTabId(tabId);
    const tab = tabsRef.current.find((t) => t.id === tabId);
    const pane = paneSelRef.current[tabId] || tab?.paneIds[0] || null;
    setActiveId(pane);
  }, []);

  const activatePane = useCallback((tabId: string, sid: string) => {
    setPaneSel((m) => ({ ...m, [tabId]: sid }));
    setActiveId(sid);
  }, []);

  /** Kill and remove one pane; closes the whole tab when it was the last one. */
  const closePane = useCallback(async (tabId: string, sid: string) => {
    const tab = tabsRef.current.find((t) => t.id === tabId);
    if (!tab) return;
    const remaining = tab.paneIds.filter((p) => p !== sid);
    const s = sessionsRef.current.get(sid);
    if (s) {
      await killTree(s.child);
      try { s.term.dispose(); } catch { /* ignore */ }
      s.hostEl?.remove();
      s.hostEl = null;
      sessionsRef.current.delete(sid);
    }
    if (remaining.length > 0) {
      setTabs((tl) => tl.map((t) => (t.id === tabId ? { ...t, paneIds: remaining } : t)));
      setPaneSel((m) => (m[tabId] === sid ? { ...m, [tabId]: remaining[0] } : m));
      if (activeIdRef.current === sid) setActiveId(remaining[0]);
      return;
    }
    // last pane: the tab goes away
    const nextTabs = tabsRef.current.filter((t) => t.id !== tabId);
    setTabs(nextTabs);
    setPaneSel((m) => {
      const n = { ...m };
      delete n[tabId];
      return n;
    });
    if (activeTabIdRef.current === tabId) {
      const neighbor = nextTabs[nextTabs.length - 1] || null;
      if (neighbor) {
        setActiveTabId(neighbor.id);
        setActiveId(paneSelRef.current[neighbor.id] || neighbor.paneIds[0]);
      } else {
        setActiveTabId(null);
        setActiveId(null);
        // always keep one terminal around
        setTimeout(() => createSessionRef.current(), 0);
      }
    } else if (activeIdRef.current === sid) {
      setActiveId(null);
    }
  }, [killTree]);

  const closeTab = useCallback(async (tabId: string) => {
    const tab = tabsRef.current.find((t) => t.id === tabId);
    if (!tab) return;
    for (const sid of tab.paneIds) {
      const s = sessionsRef.current.get(sid);
      if (s) {
        await killTree(s.child);
        try { s.term.dispose(); } catch { /* ignore */ }
        s.hostEl?.remove();
        s.hostEl = null;
        sessionsRef.current.delete(sid);
      }
    }
    const nextTabs = tabsRef.current.filter((t) => t.id !== tabId);
    setTabs(nextTabs);
    setPaneSel((m) => {
      const n = { ...m };
      delete n[tabId];
      return n;
    });
    if (activeTabIdRef.current === tabId) {
      const neighbor = nextTabs[nextTabs.length - 1] || null;
      if (neighbor) {
        setActiveTabId(neighbor.id);
        setActiveId(paneSelRef.current[neighbor.id] || neighbor.paneIds[0]);
      } else {
        setActiveTabId(null);
        setActiveId(null);
        // always keep one terminal around
        setTimeout(() => createSessionRef.current(), 0);
      }
    }
  }, [killTree]);

  const restartActive = useCallback(async () => {
    const s = getActive();
    if (!s) return;
    await killTree(s.child);
    s.child = null;
    s.alive = false;
    bumpTick();
    s.term.reset();
    s.term.write(`\x1b[2m${zh ? '正在启动新会话…' : 'starting a new session…'}\x1b[0m\r\n`);
    await spawnSession(s);
    s.term.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [killTree, spawnSession, zh, activeId]);

  const killActive = useCallback(async () => {
    const s = getActive();
    if (s) await killTree(s.child);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [killTree, activeId]);

  // ------------------------------------------------------------- mount
  useEffect(() => {
    // Sessions live in the module-level registry: create the first one only
    // when the registry is empty, and NEVER kill on unmount — leaving
    // BoxOffice (Dashboard, Literature, another app section) must keep
    // shells and ssh sessions alive. Kill/close happens only via the
    // explicit per-pane / per-tab buttons.
    if (sessionsRef.current.size === 0) createSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Fit every opened pane of the currently visible tab. */
  const fitVisiblePanes = useCallback(() => {
    const tab = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (!tab) return;
    tab.paneIds.forEach((sid) => {
      const s = sessionsRef.current.get(sid);
      if (s?.opened) {
        try { s.fit.fit(); } catch { /* ignore */ }
      }
    });
  }, []);

  // Fit the visible panes when the wrapper resizes.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0 && el.clientHeight > 0) fitVisiblePanes();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitVisiblePanes]);

  // Re-fit after any layout change (split, pane close, tab switch).
  useEffect(() => {
    requestAnimationFrame(() => fitVisiblePanes());
  }, [tabs, activeTabId, paneSel, fitVisiblePanes]);

  // Activate: fit + focus the active pane (also on BoxOffice tab switch).
  useEffect(() => {
    if (!active || !activeId) return;
    setTimeout(() => {
      fitVisiblePanes();
      const s = sessionsRef.current.get(activeId);
      if (s) {
        s.term.focus();
        if (import.meta.env.DEV) (window as any).__labspindleTerm = s.term;
      }
    }, 50);
  }, [active, activeId, fitVisiblePanes]);

  // Re-theme every session when the app theme (data-theme) changes.
  useEffect(() => {
    const mo = new MutationObserver((muts) => {
      if (!muts.some((m) => m.attributeName === 'data-theme')) return;
      const theme = currentTermTheme();
      sessionsRef.current.forEach((s) => { s.term.options.theme = theme; });
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);

  // Follow the terminal's ssh sessions: the shell-integration shim records
  // every connect (host + per-session socket) and clears the record on
  // exit. The sidebar mirrors that lifecycle — connected -> browse, exit ->
  // disconnected. The stale-record sweep runs ONCE per app run
  // (sshRecordSwept): only a record left over from a PREVIOUS run is stale.
  // Re-activating this tab while the app runs must never touch the record —
  // it belongs to a live session (killing it was the auto-disconnect bug).
  useEffect(() => {
    if (!active || !isTauri()) return;
    let cancelled = false;
    const check = async () => {
      try {
        const shim = await ensureTerminalShim();
        if (!shim || cancelled) return;
        const { readTextFile, writeTextFile } = await import('@tauri-apps/plugin-fs');
        const raw = (await readTextFile(shim.hostFile)).trim();
        if (!sshRecordSwept) {
          sshRecordSwept = true;
          if (raw) {
            // stale record from a previous run — kill its master, start clean
            const sp = raw.indexOf(' ');
            const oldHost = sp > 0 ? raw.slice(0, sp) : raw;
            const oldSocket = sp > 0 ? raw.slice(sp + 1) : '';
            if (oldSocket) {
              try {
                const { Command } = await import('@tauri-apps/plugin-shell');
                await Command.create('/bin/zsh', [
                  '-c',
                  `/usr/bin/ssh -o ControlPath='${oldSocket.replace(/'/g, `'\\''`)}' -O exit ${oldHost} >/dev/null 2>&1; exit 0`,
                ]).execute();
              } catch { /* best effort */ }
            }
            await writeTextFile(shim.hostFile, '');
            return;
          }
        }
        if (!raw) {
          if (remoteRef.current) setRemote(null);
          return;
        }
        const sp = raw.indexOf(' ');
        const host = sp > 0 ? raw.slice(0, sp) : raw;
        const socket = sp > 0 ? raw.slice(sp + 1) : '';
        const cur = remoteRef.current;
        if (host && (!cur || cur.host !== host || cur.socket !== socket)) {
          setRemote({ host, socket });
          setShowFiles(true);
        }
      } catch {
        if (remoteRef.current) setRemote(null);
      }
    };
    void check();
    const t = setInterval(check, 2000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [active]);

  // ------------------------------------------------------------- search
  const runSearch = (query: string, backwards = false, incremental = false) => {
    const s = getActive();
    if (!s?.search) return;
    if (!query) {
      try { s.search.clearDecorations(); } catch { /* ignore */ }
      setMatchCount(null);
      setNotFound(false);
      return;
    }
    const opts = { caseSensitive: false, incremental, decorations: searchDecorations() };
    const found = backwards ? s.search.findPrevious(query, opts) : s.search.findNext(query, opts);
    setNotFound(!found);
  };

  const closeSearch = () => {
    const s = getActive();
    if (s?.search) { try { s.search.clearDecorations(); } catch { /* ignore */ } }
    setSearchOpen(false);
    setMatchCount(null);
    setNotFound(false);
    s?.term.focus();
  };

  const openSearch = () => {
    setSearchOpen(true);
    const sel = getActive()?.term.getSelection();
    if (sel && !sel.includes('\n')) setSearchQuery(sel);
    setTimeout(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    }, 30);
  };
  openSearchRef.current = openSearch;

  // Switching tabs closes the search overlay (it acts on the active buffer).
  useEffect(() => {
    setSearchOpen((open) => {
      if (open) {
        const s = activeIdRef.current ? sessionsRef.current.get(activeIdRef.current) : null;
        if (s?.search) { try { s.search.clearDecorations(); } catch { /* ignore */ } }
      }
      return false;
    });
    setMatchCount(null);
    setNotFound(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  // -------------------------------------------------------- paste history
  const pasteFromHistory = (text: string) => {
    const s = getActive();
    if (s) {
      try { s.term.paste(text); } catch { writeToActive(text); }
      s.term.focus();
    }
    setShowPasteHistory(false);
  };

  // ------------------------------------------------------------ toolbar
  const setFont = (delta: number) => {
    const s = getActive();
    if (!s) return;
    const next = Math.min(22, Math.max(10, (s.term.options.fontSize || 13) + delta));
    sessionsRef.current.forEach((sess) => {
      sess.term.options.fontSize = next;
      try { sess.fit.fit(); } catch { /* ignore */ }
    });
    localStorage.setItem(FONT_KEY, String(next));
  };

  const copyOut = async () => {
    const s = getActive();
    if (!s) return;
    let text = s.term.getSelection();
    if (!text) {
      const buf = s.term.buffer.active;
      const lines: string[] = [];
      for (let i = 0; i < buf.length; i++) {
        lines.push(buf.getLine(i)?.translateToString(true) ?? '');
      }
      text = lines.join('\n').replace(/\s+$/g, '');
    }
    try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
  };

  const clearScreen = () => {
    const s = getActive();
    if (!s) return;
    if (s.child && s.alive) {
      // Like pressing Ctrl+L: the shell clears the viewport; scrollback is
      // preserved (ED3 is stripped from the output stream).
      void s.child.write('\x0c');
    } else {
      s.term.write('\x1b[H\x1b[2J');
    }
    s.term.focus();
  };

  const writeToActive = (text: string) => {
    const s = getActive();
    if (s && s.child && s.alive) {
      void s.child.write(text);
      s.term.focus();
    }
  };

  // ------------------------------------------------------------- sidebar
  const insertPath = useCallback((path: string) => {
    const quoted = /[\s'"$\\]/.test(path) ? `'${path.replace(/'/g, `'\\''`)}'` : path;
    writeToActive(quoted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  const openInEditor = useCallback(async (path: string) => {
    try {
      const { readFile } = await import('@tauri-apps/plugin-fs');
      const { readDocumentFile } = await import('@/lib/importFiles');
      const { docTypeFromExtension } = await import('@/lib/fileFormats');
      const name = path.split('/').pop() || 'file';
      const bytes = await readFile(path);
      const imported = await readDocumentFile(new File([bytes], name));
      const store = useStore.getState();
      const existing = store.protocols.find((p) => p.filePath === path);
      if (existing) {
        const tab = store.boxOfficeTabs.find((t) => t.protocolId === existing.id && !t.isLibrary);
        if (tab) {
          store.activateBoxOfficeTab(tab.id);
          return;
        }
        store.addBoxOfficeTab(existing, imported.content, null);
        return;
      }
      const ext = name.split('.').pop()?.toLowerCase() || '';
      const docType = docTypeFromExtension(ext) || 'code';
      const title = name.replace(/\.[^.]+$/, '');
      const newId = store.addFileBackedProtocol(
        { title, steps: [], category: '', tags: [], projectId: null, docType, settings: {} },
        path
      );
      const created = useStore.getState().protocols.find((p) => p.id === newId);
      if (created) store.addBoxOfficeTab(created, imported.content, null);
    } catch (err: any) {
      const s = getActive();
      s?.term.write(`\x1b[31m${zh ? '无法在编辑器中打开：' : 'Could not open in editor: '}${err?.message || String(err)}\x1b[0m\r\n`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zh, activeId]);

  /** Open a REMOTE file in the Code Editor: fetch it through the terminal's
   *  live ssh session, create (or refresh) a remote-backed document, and jump
   *  to its tab. Saving writes back through the same session. */
  const openRemoteInEditor = useCallback(async (path: string) => {
    const r = remoteRef.current;
    if (!r) return;
    try {
      const { fetchRemoteText } = await import('@/lib/remoteFs');
      const text = await fetchRemoteText(r.host, r.socket, path);
      const store = useStore.getState();
      const existing = store.protocols.find(
        (p) => (p.settings as any)?.remote?.host === r.host && (p.settings as any)?.remote?.path === path
      );
      if (existing) {
        const tab = store.boxOfficeTabs.find((t) => t.protocolId === existing.id && !t.isLibrary);
        if (tab) {
          // Already open — never clobber unsaved edits; just focus it.
          store.activateBoxOfficeTab(tab.id);
          return;
        }
        // Not open: refresh the library copy from the server, then open.
        store.updateProtocol(existing.id, { description: text });
        const fresh = useStore.getState().protocols.find((p) => p.id === existing.id) || existing;
        store.addBoxOfficeTab(fresh, text, null);
        return;
      }
      const name = path.split('/').pop() || 'file';
      const newId = store.addProtocol({
        title: name, // keep the extension — it drives language detection
        description: text,
        steps: [],
        category: '',
        tags: [],
        projectId: null,
        docType: 'code',
        settings: { remote: { host: r.host, path } },
      });
      const created = useStore.getState().protocols.find((p) => p.id === newId);
      if (created) store.addBoxOfficeTab(created, text, null);
    } catch (err: any) {
      const s = getActive();
      s?.term.write(`\x1b[31m${zh ? '无法在编辑器中打开远程文件：' : 'Could not open remote file in editor: '}${err?.message || String(err)}\x1b[0m\r\n`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zh, activeId]);

  // ------------------------------------------------------------ snippets
  const saveSnippets = (next: Snippet[]) => {
    setSnippets(next);
    localStorage.setItem(SNIPPETS_KEY, JSON.stringify(next));
  };

  const submitSnippetForm = () => {
    if (!snippetForm) return;
    const name = snippetForm.name.trim();
    const command = snippetForm.command.trim();
    if (!name || !command) return;
    if (snippetForm.id) {
      saveSnippets(snippets.map((s) => (s.id === snippetForm.id ? { ...s, name, command } : s)));
    } else {
      saveSnippets([...snippets, { id: `sn-${Date.now()}`, name, command }]);
    }
    setSnippetForm(null);
  };

  const activeSession = getActive();

  // -------------------------------------------------------------- render
  return (
    <div ref={rootRef} className="flex flex-1 min-h-0 h-full">
      {showFiles && (
        <>
          <div
            className="shrink-0 border-r border-[var(--border-color)] min-h-0 overflow-hidden"
            style={{ width: sidebarWidth }}
          >
            <FileSidebar
              lang={lang}
              remote={remote}
              onInsertPath={insertPath}
              onOpenInEditor={(p) => void openInEditor(p)}
              onOpenRemoteInEditor={(p) => void openRemoteInEditor(p)}
              onClose={() => setShowFiles(false)}
            />
          </div>
          <div
            className="w-1 shrink-0 cursor-col-resize transition-colors hover:bg-[var(--primary)]"
            style={{ backgroundColor: 'var(--border-color)' }}
            onMouseDown={startSidebarDrag}
            onDoubleClick={() => setShowFiles(false)}
            title={zh ? '拖动调整宽度 · 拖到最左或双击折叠' : 'Drag to resize · drag to the edge or double-click to collapse'}
          />
        </>
      )}

      <div className="flex flex-col flex-1 min-w-0 min-h-0">
        {/* toolbar */}
        <div className="flex items-center gap-2 px-4 py-1.5 border-b border-[var(--border-color)] shrink-0 bg-[var(--bg-card)]">
          <TerminalSquare className="w-4 h-4" style={{ color: 'var(--cat-cyan)' }} />
          <span className="text-xs text-[var(--text-muted)] truncate flex-1">
            zsh · PTY
            {activeSession?.alive ? (
              <span className="ml-2" style={{ color: 'var(--cat-emerald)' }}>● {zh ? '会话中' : 'active'}</span>
            ) : (
              <span className="ml-2 text-[var(--text-muted)]">○ {zh ? '已结束' : 'ended'}</span>
            )}
          </span>
          <button
            onClick={() => setShowFiles((f) => !f)}
            className={`btn-ghost text-xs py-1 px-2 ${showFiles ? 'text-[var(--primary)]' : ''}`}
            title={zh ? '文件浏览器' : 'File browser'}
          >
            <FolderTree className="w-3.5 h-3.5" /> {zh ? '文件' : 'Files'}
          </button>
          <button onClick={() => void restartActive()} className="btn-ghost text-xs py-1 px-2" title={zh ? '重启当前会话（调整窗口大小后使用）' : 'Restart this session (use after resizing the window)'}>
            <RotateCw className="w-3.5 h-3.5" /> {zh ? '重启' : 'Restart'}
          </button>
          {activeSession?.alive && (
            <button onClick={() => void killActive()} className="btn-danger text-xs py-1 px-2" title={zh ? '终止当前会话' : 'Kill this session'}>
              <Square className="w-3 h-3" /> {zh ? '终止' : 'Kill'}
            </button>
          )}
          <button onClick={() => splitActive('row')} className="btn-ghost text-xs py-1 px-2" title={zh ? '向右拆分：当前标签页新增并排窗格' : 'Split right: add a side-by-side pane to this tab'}>
            <Columns2 className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => splitActive('column')} className="btn-ghost text-xs py-1 px-2" title={zh ? '向下拆分：当前标签页新增上下窗格' : 'Split down: add a stacked pane to this tab'}>
            <Rows2 className="w-3.5 h-3.5" />
          </button>
          <div className="relative">
            <button
              onClick={() => setShowSsh((v) => !v)}
              className={`btn-ghost text-xs py-1 px-2 ${showSsh ? 'text-[var(--primary)]' : ''}`}
              title={zh ? 'SSH 连接（支持 X11 转发）' : 'SSH connect (with X11 forwarding)'}
            >
              <Network className="w-3.5 h-3.5" />
            </button>
            {showSsh && (
              <div className="absolute right-0 top-full mt-1 z-30">
                <SshConnect
                  lang={lang}
                  onClose={() => setShowSsh(false)}
                  onConnect={(command) => {
                    setShowSsh(false);
                    // Ctrl+C first: clears any half-typed line so the ssh
                    // command never merges with leftover prompt text.
                    // The sidebar follows via the shim's session record.
                    writeToActive('\x03' + command + '\r');
                  }}
                />
              </div>
            )}
          </div>
          <button onClick={copyOut} className="btn-ghost text-xs py-1 px-2" title={zh ? '复制选中内容（无选中时复制全部）' : 'Copy selection (or everything)'}>
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => (searchOpen ? closeSearch() : openSearch())}
            className={`btn-ghost text-xs py-1 px-2 ${searchOpen ? 'text-[var(--primary)]' : ''}`}
            title={zh ? '搜索终端内容 (⌘F)' : 'Search terminal (⌘F)'}
          >
            <Search className="w-3.5 h-3.5" />
          </button>
          <div className="relative">
            <button
              onClick={() => setShowPasteHistory((v) => !v)}
              className={`btn-ghost text-xs py-1 px-2 ${showPasteHistory ? 'text-[var(--primary)]' : ''}`}
              title={zh ? '粘贴历史（最近 20 条）' : 'Paste history (last 20)'}
            >
              <ClipboardList className="w-3.5 h-3.5" />
            </button>
            {showPasteHistory && (
              <div className="absolute right-0 top-full mt-1 z-30 w-80 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] shadow-lg overflow-hidden">
                <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--border-color)]">
                  <span className="text-[11px] font-semibold text-[var(--text-primary)]">{zh ? '粘贴历史' : 'Paste history'}</span>
                  <button
                    onClick={() => setPasteHistory([])}
                    className="text-[11px] text-[var(--text-muted)] hover:text-[var(--danger)]"
                  >
                    {zh ? '清空' : 'Clear'}
                  </button>
                </div>
                <div className="max-h-64 overflow-auto p-1">
                  {pasteHistory.length === 0 && (
                    <p className="text-[11px] text-[var(--text-muted)] px-2 py-3 text-center">
                      {zh ? '暂无粘贴记录' : 'Nothing pasted yet'}
                    </p>
                  )}
                  {pasteHistory.map((text, i) => {
                    const lines = text.split('\n').length;
                    const preview = text.replace(/\s+/g, ' ').trim().slice(0, 80);
                    return (
                      <button
                        key={`${i}-${text.length}`}
                        onClick={() => pasteFromHistory(text)}
                        className="block w-full text-left px-2 py-1.5 rounded-md hover:bg-[var(--bg-elevated)]"
                        title={zh ? '再次粘贴到终端' : 'Paste into the terminal again'}
                      >
                        <span className="block font-mono text-[11px] text-[var(--text-primary)] truncate">{preview}</span>
                        {lines > 1 && (
                          <span className="block text-[10px] text-[var(--text-muted)]">
                            {zh ? `${lines} 行` : `${lines} lines`}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <button onClick={clearScreen} className="btn-ghost text-xs py-1 px-2" title={zh ? '清屏 (Ctrl+L)' : 'Clear screen (Ctrl+L)'}>
            <Eraser className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => setFont(-1)} className="btn-ghost text-xs py-1 px-2" title={zh ? '减小字号' : 'Smaller font'}>A−</button>
          <button onClick={() => setFont(1)} className="btn-ghost text-xs py-1 px-2" title={zh ? '增大字号' : 'Larger font'}>A+</button>
          <button
            onClick={() => setShowSnippets((s) => !s)}
            className={`btn-ghost text-xs py-1 px-2 ${showSnippets ? 'text-[var(--primary)]' : ''}`}
            title={zh ? '命令片段库' : 'Snippet library'}
          >
            <BookMarked className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* session tab strip */}
        <div className="flex items-center gap-1 px-2 pt-1.5 pb-0 border-b border-[var(--border-color)] shrink-0 bg-[var(--bg-card)] overflow-x-auto">
          {tabs.map((t) => {
            const apId = paneSel[t.id] || t.paneIds[0];
            const ap = sessionsRef.current.get(apId);
            return (
              <div
                key={t.id}
                onClick={() => activateTab(t.id)}
                className={[
                  'group flex items-center gap-1.5 px-2.5 py-1 rounded-t-md border-t border-x cursor-pointer select-none text-xs',
                  t.id === activeTabId
                    ? 'bg-[var(--bg-page)] border-[var(--border-color)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-elevated)] border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-page)]',
                ].join(' ')}
              >
                <span
                  className="inline-block w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: ap?.alive ? 'var(--cat-emerald)' : 'var(--text-muted)' }}
                />
                zsh {ap?.n ?? '?'}
                {t.paneIds.length > 1 && (
                  <span className="text-[10px] text-[var(--text-muted)]" title={zh ? `${t.paneIds.length} 个窗格` : `${t.paneIds.length} panes`}>
                    ⫿{t.paneIds.length}
                  </span>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); void closeTab(t.id); }}
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                  title={zh ? '关闭此终端' : 'Close this terminal'}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
          <button
            onClick={createSession}
            className="flex items-center gap-1 px-2 py-1 mb-0.5 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            title={zh ? '新建终端标签页' : 'New terminal tab'}
          >
            <Plus className="w-3.5 h-3.5" /> {zh ? '新终端' : 'New terminal'}
          </button>
        </div>

        {/* terminal surfaces (one per pane, kept alive when hidden) */}
        <div ref={wrapRef} className="flex-1 min-h-0 relative" style={{ backgroundColor: 'var(--bg-page)' }}>
          {tabs.map((t) => (
            <div
              key={t.id}
              className={t.id === activeTabId ? 'absolute inset-0 flex' : 'hidden absolute inset-0 flex'}
              style={{ flexDirection: t.direction }}
            >
              {t.paneIds.map((sid, idx) => (
                <div
                  key={sid}
                  onMouseDown={() => activatePane(t.id, sid)}
                  className={[
                    'flex-1 min-w-0 min-h-0 relative',
                    t.direction === 'row' && idx > 0 ? 'border-l border-[var(--border-color)]' : '',
                    t.direction === 'column' && idx > 0 ? 'border-t border-[var(--border-color)]' : '',
                  ].join(' ')}
                >
                  <div ref={(el) => attachContainer(sid, el)} className="absolute inset-0 px-2 py-1" />
                  {t.paneIds.length > 1 && (
                    <button
                      onClick={(e) => { e.stopPropagation(); void closePane(t.id, sid); }}
                      className="absolute top-1 right-1 z-10 p-0.5 rounded opacity-40 hover:opacity-100 hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                      title={zh ? '关闭此窗格' : 'Close this pane'}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ))}
          {searchOpen && (
            <div className="absolute right-3 top-2 z-10 flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2 py-1 shadow-lg">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  runSearch(e.target.value, false, true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    runSearch(searchQuery, e.shiftKey, false);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    closeSearch();
                  }
                }}
                placeholder={zh ? '搜索终端…' : 'Search terminal…'}
                className="w-40 bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
              />
              <span className="min-w-[3.5rem] text-center text-[10px] text-[var(--text-muted)]">
                {searchQuery
                  ? notFound
                    ? (zh ? '无结果' : 'No results')
                    : matchCount !== null
                      ? (zh ? `${matchCount} 个匹配` : `${matchCount} found`)
                      : ''
                  : ''}
              </span>
              <button
                onClick={() => runSearch(searchQuery, true)}
                className="p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                title={zh ? '上一个 (Shift+Enter)' : 'Previous (Shift+Enter)'}
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => runSearch(searchQuery, false)}
                className="p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                title={zh ? '下一个 (Enter)' : 'Next (Enter)'}
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={closeSearch}
                className="p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                title={zh ? '关闭 (Esc)' : 'Close (Esc)'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* hint bar */}
        <div className="px-4 py-1 border-t border-[var(--border-color)] shrink-0 bg-[var(--bg-card)] flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
          <span>Ctrl+C {zh ? '中断' : 'interrupt'}</span>
          <span>Ctrl+D {zh ? '结束/退出' : 'EOF/exit'}</span>
          <span className="hidden md:inline">{zh ? '多行粘贴由 zsh 安全插入（不会自动执行）' : 'multi-line paste is inserted safely by zsh (never auto-runs)'}</span>
          <button
            onClick={() => {
              setShowSnippets(true);
              const sel = getActive()?.term.getSelection();
              if (sel) setSnippetForm({ id: null, name: '', command: sel });
            }}
            className="ml-auto inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
            title={zh ? '把选中文本保存为片段' : 'Save selected text as a snippet'}
          >
            <Plus className="w-3 h-3" /> {zh ? '存为片段' : 'Save snippet'}
          </button>
        </div>
      </div>

      {/* snippets panel */}
      {showSnippets && (
        <div className="w-72 shrink-0 border-l border-[var(--border-color)] bg-[var(--bg-card)] flex flex-col min-h-0">
          <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-color)]">
            <span className="text-xs font-semibold text-[var(--text-primary)]">{zh ? '命令片段' : 'Snippets'}</span>
            <button onClick={() => setShowSnippets(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-auto p-2 space-y-1">
            {snippets.length === 0 && (
              <p className="text-xs text-[var(--text-muted)] p-2">
                {zh
                  ? '暂无片段。选中终端文本后点“存为片段”，或点击下方按钮。'
                  : 'No snippets yet. Select text in the terminal and press “Save snippet”, or use the button below.'}
              </p>
            )}
            {snippets.map((s) => (
              <div key={s.id} className="group rounded-lg border border-[var(--border-color)] p-2 hover:bg-[var(--bg-elevated)]">
                <div className="flex items-center gap-1">
                  <span className="flex-1 text-xs font-medium text-[var(--text-primary)] truncate">{s.name}</span>
                  <button
                    onClick={() => { writeToActive(s.command + '\r'); }}
                    className="p-1 rounded hover:bg-[var(--bg-page)]"
                    style={{ color: 'var(--cat-emerald)' }}
                    title={zh ? '运行' : 'Run'}
                  >
                    <Play className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => setSnippetForm({ id: s.id, name: s.name, command: s.command })}
                    className="p-1 rounded hover:bg-[var(--bg-page)] text-[var(--text-muted)]"
                    title={zh ? '编辑' : 'Edit'}
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => saveSnippets(snippets.filter((x) => x.id !== s.id))}
                    className="p-1 rounded hover:bg-[var(--danger-soft)] text-[var(--text-muted)] hover:text-[var(--danger)]"
                    title={zh ? '删除' : 'Delete'}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <button
                  onClick={() => writeToActive(s.command)}
                  className="block w-full text-left font-mono text-[11px] text-[var(--text-muted)] truncate mt-0.5"
                  title={zh ? '填入命令行（不执行）' : 'Type into the command line (does not run)'}
                >
                  {s.command}
                </button>
              </div>
            ))}
          </div>
          {snippetForm && (
            <div className="border-t border-[var(--border-color)] p-3 space-y-2">
              <input
                className="input w-full text-xs py-1.5"
                placeholder={zh ? '片段名称' : 'Snippet name'}
                value={snippetForm.name}
                onChange={(e) => setSnippetForm({ ...snippetForm, name: e.target.value })}
              />
              <textarea
                className="textarea w-full text-xs font-mono py-1.5"
                rows={3}
                placeholder={zh ? '命令' : 'Command'}
                value={snippetForm.command}
                onChange={(e) => setSnippetForm({ ...snippetForm, command: e.target.value })}
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => setSnippetForm(null)} className="btn-ghost text-xs py-1 px-2">
                  {zh ? '取消' : 'Cancel'}
                </button>
                <button onClick={submitSnippetForm} className="btn-primary text-xs py-1 px-2">
                  {zh ? '保存' : 'Save'}
                </button>
              </div>
            </div>
          )}
          {!snippetForm && (
            <div className="border-t border-[var(--border-color)] p-2">
              <button
                onClick={() => setSnippetForm({ id: null, name: '', command: '' })}
                className="btn-secondary w-full text-xs py-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> {zh ? '新建片段' : 'New snippet'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
