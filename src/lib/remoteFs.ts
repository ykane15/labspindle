// =====================================================================
// Remote filesystem helpers for the Terminal file sidebar.
//
// Pure functions (node-testable): host sanitizing, ssh command builders
// (with a shared ControlMaster connection so browsing reuses the auth of
// the interactive session started by the SSH connect helper), and an
// `ls -la` parser that copes with GNU (--time-style=long-iso) and BSD
// date formats, spaces in names, and symlinks.
// =====================================================================

export interface RemoteEntry {
  name: string;
  isDir: boolean;
  size: number;
  mtimeText: string;
  mtimeKey: number;
}

/** Only user@host / alias / IP shapes — blocks shell metacharacters. */
export function sanitizeHost(host: string): string {
  const h = host.trim();
  if (!/^[a-zA-Z0-9._@-]+$/.test(h)) throw new Error(`invalid host: ${host}`);
  return h;
}

/** The interactive command typed into the terminal by the SSH helper.
 *  Plain ssh — the shell-integration shim adds the shared-connection
 *  options and records the session for the sidebar. */
export function buildConnectCommand(host: string, x11: boolean): string {
  const h = sanitizeHost(host);
  return `ssh ${x11 ? '-X ' : ''}${h}`;
}

/** Quote a path for the REMOTE shell (single quotes, '\'' escaping). */
export function remoteQuote(path: string): string {
  return `'${path.replace(/'/g, `'\\''`)}'`;
}

/** Escape a string so it survives inside zsh double quotes. */
function dq(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/`/g, '\\`');
}

/** Full local zsh script for one non-interactive ssh exec call that rides
 *  the terminal session's master connection (recorded by the shim). */
export function buildExecScript(host: string, controlPath: string, remoteCmd: string): string {
  const h = sanitizeHost(host);
  const cp = controlPath.replace(/'/g, `'\\''`);
  return `ssh -o BatchMode=yes -o ConnectTimeout=6 -o ControlPath='${cp}' ${h} "${dq(remoteCmd)}"`;
}

export function joinPath(base: string, name: string): string {
  return base.endsWith('/') ? base + name : `${base}/${name}`;
}

export function parentPath(path: string): string {
  const p = path.replace(/\/+$/, '');
  if (p === '' || p === '/') return '/';
  return p.split('/').slice(0, -1).join('/') || '/';
}

/** Parse `ls -la` output (GNU long-iso or BSD). Returns null for
 *  unparseable lines; skips `total`, `.` and `..`. */
export function parseLsOutput(text: string): RemoteEntry[] {
  const out: RemoteEntry[] = [];
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('total') || line.startsWith('d????')) continue;
    const f = line.split(/\s+/);
    if (f.length < 8) continue;
    const mode = f[0];
    if (!/^[-dlbcps]/.test(mode)) continue;
    const isGnuDate = /^\d{4}-\d{2}-\d{2}$/.test(f[5]);
    const nameStart = isGnuDate ? 7 : 8;
    if (f.length <= nameStart) continue;
    let name = f.slice(nameStart).join(' ');
    // symlinks list as "name -> target"
    const arrow = name.indexOf(' -> ');
    if (mode[0] === 'l' && arrow > 0) name = name.slice(0, arrow);
    if (name === '.' || name === '..') continue;
    const size = parseInt(f[4], 10);
    let mtimeText = '';
    let mtimeKey = 0;
    if (isGnuDate) {
      mtimeText = `${f[5]} ${f[6]}`;
      const t = Date.parse(`${f[5]}T${f[6]}`);
      mtimeKey = Number.isFinite(t) ? t : 0;
    } else {
      // BSD: "Dec  3 12:00" (recent) or "Dec  3  2025" (old)
      mtimeText = `${f[5]} ${f[6]} ${f[7]}`;
      const mon = BSD_MONTHS[f[5]];
      if (mon !== undefined) {
        const day = parseInt(f[6], 10) || 1;
        const hm = f[7].match(/^(\d{1,2}):(\d{2})$/);
        const d = new Date();
        if (hm) {
          d.setMonth(mon, day);
          d.setHours(parseInt(hm[1], 10), parseInt(hm[2], 10), 0, 0);
        } else {
          d.setFullYear(parseInt(f[7], 10) || d.getFullYear(), mon, day);
          d.setHours(0, 0, 0, 0);
        }
        mtimeKey = d.getTime();
      }
    }
    out.push({ name, isDir: mode[0] === 'd', size: Number.isFinite(size) ? size : 0, mtimeText, mtimeKey });
  }
  return out;
}

const BSD_MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

/** Finder-style "Kind" column, bilingual. */
export function kindOf(name: string, isDir: boolean, zh: boolean): string {
  if (isDir) return zh ? '文件夹' : 'Folder';
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toUpperCase() : '';
  if (!ext || ext.length > 6) return zh ? '文件' : 'File';
  return zh ? `${ext} 文件` : `${ext} file`;
}

/** Finder-style size: folders show a dash, files B/KB/MB/GB. */
export function formatSize(size: number, isDir: boolean): string {
  if (isDir) return '—';
  if (size < 1024) return `${size} B`;
  if (size < 1048576) return `${(size / 1024).toFixed(size < 10240 ? 1 : 0)} KB`;
  if (size < 1073741824) return `${(size / 1048576).toFixed(size < 10485760 ? 1 : 0)} MB`;
  return `${(size / 1073741824).toFixed(1)} GB`;
}

/** Local datetime -> "YYYY-MM-DD HH:mm". */
export function formatDateTime(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// =====================================================================
// Remote-backed editing (Code Editor opens/saves files on the server)
// =====================================================================

/** Cap for editing a remote file as text. */
export const REMOTE_EDIT_MAX = 16 * 1024 * 1024; // 16 MB

/** Parse the shim's host record file ("host socket"). Null when empty. */
export function parseHostRecord(raw: string): { host: string; socket: string } | null {
  const t = raw.trim();
  if (!t) return null;
  const sp = t.indexOf(' ');
  if (sp <= 0) return null;
  const socket = t.slice(sp + 1).trim();
  if (!socket) return null;
  return { host: t.slice(0, sp), socket };
}

/** Parse `wc -c` output into a byte count. Null when unparseable. */
export function parseByteCount(stdout: string): number | null {
  const m = stdout.trim().match(/^(\d+)/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}

/** NUL byte in the first chunk => treat as binary. */
export function looksBinary(sample: string): boolean {
  return sample.slice(0, 4096).includes('\0');
}

/** Local zsh script: stream a local temp file into the remote path
 *  ATOMICALLY (write to a sibling temp name, then mv over the target), so a
 *  dropped connection can never leave a truncated remote file. */
export function buildRemoteWriteScript(host: string, controlPath: string, remotePath: string, localTmpPath: string, tmpSuffix: string): string {
  const h = sanitizeHost(host);
  const cp = controlPath.replace(/'/g, `'\\''`);
  const tmp = `${remotePath}.labspindle-tmp-${tmpSuffix}`;
  const remoteCmd = `set -e; cat > ${remoteQuote(tmp)} && mv -f ${remoteQuote(tmp)} ${remoteQuote(remotePath)}`;
  return `ssh -o BatchMode=yes -o ConnectTimeout=8 -o ControlPath='${cp}' ${h} "${dq(remoteCmd)}" < ${remoteQuote(localTmpPath)}`;
}

// ---------------------------------------------------------- Tauri-backed

async function runZsh(script: string): Promise<{ code: number; stdout: string; stderr: string }> {
  const { Command } = await import('@tauri-apps/plugin-shell');
  const r = await Command.create('/bin/zsh', ['-c', script]).execute();
  return { code: r.code ?? 1, stdout: r.stdout || '', stderr: r.stderr || '' };
}

/** One non-interactive ssh exec riding the terminal session's master. */
export async function sshExec(host: string, socket: string, remoteCmd: string): Promise<{ code: number; stdout: string; stderr: string }> {
  return runZsh(buildExecScript(host, socket, remoteCmd));
}

/** Fetch a remote file as text for editing. Throws with a clear message on
 *  unreadable / oversized / binary files. */
export async function fetchRemoteText(host: string, socket: string, path: string): Promise<string> {
  const sizeR = await sshExec(host, socket, `wc -c < ${remoteQuote(path)}`);
  if (sizeR.code !== 0) throw new Error(sizeR.stderr.trim() || sizeR.stdout.trim() || 'cannot read file');
  const size = parseByteCount(sizeR.stdout) ?? 0;
  if (size > REMOTE_EDIT_MAX) {
    throw new Error(`file too large to edit remotely (${(size / 1048576).toFixed(1)} MB > ${REMOTE_EDIT_MAX / 1048576} MB)`);
  }
  const r = await sshExec(host, socket, `cat ${remoteQuote(path)}`);
  if (r.code !== 0) throw new Error(r.stderr.trim() || r.stdout.trim() || 'read failed');
  if (looksBinary(r.stdout)) throw new Error('binary file — cannot edit as text');
  return r.stdout;
}

/** Write bytes to a remote path atomically and VERIFY the result (byte
 *  count). Throws on any failure — the caller keeps the editor content, so
 *  nothing is ever lost. */
export async function writeRemoteFile(host: string, socket: string, remotePath: string, bytes: Uint8Array): Promise<void> {
  const { appLocalDataDir, join } = await import('@tauri-apps/api/path');
  const { mkdir, writeFile, remove } = await import('@tauri-apps/plugin-fs');
  const dir = await join(await appLocalDataDir(), 'remote-save');
  await mkdir(dir, { recursive: true });
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const tmp = await join(dir, `w-${suffix}`);
  await writeFile(tmp, bytes);
  try {
    const w = await runZsh(buildRemoteWriteScript(host, socket, remotePath, tmp, suffix));
    if (w.code !== 0) throw new Error(w.stderr.trim() || w.stdout.trim() || `ssh exited ${w.code}`);
    const v = await sshExec(host, socket, `wc -c < ${remoteQuote(remotePath)}`);
    const n = parseByteCount(v.stdout);
    if (v.code !== 0 || n === null) {
      throw new Error('could not verify the server copy — your text is still safe in the editor');
    }
    if (n !== bytes.length) {
      throw new Error(`server copy is ${n} bytes but ${bytes.length} were sent — your text is still safe in the editor`);
    }
  } finally {
    try { await remove(tmp); } catch { /* best effort */ }
  }
}
