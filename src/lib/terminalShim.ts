// =====================================================================
// Terminal shell integration (VS Code-style ZDOTDIR shim).
//
// Our PTY spawns zsh with ZDOTDIR pointing at a generated shim directory.
// The shim sources the user's real zsh config untouched, then prepends a
// shim bin dir to PATH containing an `ssh` wrapper that:
//   1. adds ControlMaster/ControlPersist options (shared connection), and
//   2. records the destination host to ~/.ssh/labspindle-last-ssh-host,
// so the file sidebar can follow the terminal's ssh session automatically
// (MobaXterm-style) — including password logins, since the master
// connection keeps the auth for 15 minutes.
// Only shells spawned by LabSpindle are affected; Terminal.app etc. are not.
// =====================================================================

import { isTauri } from '@/lib/tauri';
import { parseHostRecord } from '@/lib/remoteFs';

const SSH_SHIM = `#!/bin/zsh
# LabSpindle ssh wrapper: shared per-session connection + follow the session.
# The Files sidebar mirrors this session's lifecycle: connect -> browse,
# exit -> disconnected. No exec: we need to run cleanup after ssh returns.
dest=""
skip=0
for a in "$@"; do
  if (( skip )); then skip=0; continue; fi
  case "$a" in
    -p|-i|-F|-l|-o|-J|-L|-R|-D|-E|-b|-c|-e|-m|-O|-Q|-S|-W|-w|-B|-C|-P|-I) skip=1 ;;
    -*) ;;
    *) dest="$a"; break ;;
  esac
done
# per-session socket: multiple tabs to the same host never share a master
sock="$HOME/.ssh/labspindle-cm-$$-%r@%h:%p"
if [[ -n "$dest" ]]; then
  mkdir -p "$HOME/.ssh" 2>/dev/null
  print -r -- "$dest $sock" >| "$HOME/.ssh/labspindle-last-ssh-host" 2>/dev/null
fi
/usr/bin/ssh -o ControlMaster=auto -o ControlPath="$sock" -o ControlPersist=15m -o ServerAliveInterval=30 -o ServerAliveCountMax=6 "$@"
rc=$?
if [[ -n "$dest" ]]; then
  # session over: kill this session's master (nothing lingers) and unfollow
  /usr/bin/ssh -o ControlPath="$sock" -O exit "$dest" >/dev/null 2>&1
  cur=$(cat "$HOME/.ssh/labspindle-last-ssh-host" 2>/dev/null)
  [[ "$cur" == "$dest $sock" ]] && print -n "" >| "$HOME/.ssh/labspindle-last-ssh-host" 2>/dev/null
fi
exit $rc
`;

function zshenv(shimBin: string): string {
  return `# LabSpindle shell integration — sources your real config, then adds the ssh wrapper.
export USER_ZDOTDIR="\${LABSPINDLE_USER_ZDOTDIR:-$HOME}"
[[ -f "$USER_ZDOTDIR/.zshenv" ]] && source "$USER_ZDOTDIR/.zshenv"
path=("${shimBin}" $path)
`;
}

function zprofile(): string {
  return `# LabSpindle shell integration
[[ -f "$USER_ZDOTDIR/.zprofile" ]] && source "$USER_ZDOTDIR/.zprofile"
`;
}

function zshrc(shimBin: string): string {
  return `# LabSpindle shell integration
[[ -f "$USER_ZDOTDIR/.zshrc" ]] && source "$USER_ZDOTDIR/.zshrc"
# re-prepend after /etc/zprofile's path_helper
path=("${shimBin}" $path)
`;
}

function zlogin(): string {
  return `# LabSpindle shell integration
[[ -f "$USER_ZDOTDIR/.zlogin" ]] && source "$USER_ZDOTDIR/.zlogin"
`;
}

export interface ShimPaths {
  zdotdir: string;
  shimBin: string;
  hostFile: string;
}

const SHIM_VERSION = '4'; // bump when SSH_SHIM/zsh files change
let cached: ShimPaths | null = null;

/** Create the shim directory/files (rewrites when the version changes). */
export async function ensureTerminalShim(): Promise<ShimPaths | null> {
  if (!isTauri()) return null;
  if (cached) return cached;
  const { appLocalDataDir, join, homeDir } = await import('@tauri-apps/api/path');
  const { mkdir, writeTextFile, readTextFile } = await import('@tauri-apps/plugin-fs');
  const { Command } = await import('@tauri-apps/plugin-shell');
  const base = await join(await appLocalDataDir(), 'terminal-shim');
  const zdotdir = await join(base, 'zsh');
  const shimBin = await join(base, 'bin');
  const versionFile = await join(base, 'VERSION');
  let current = '';
  try { current = (await readTextFile(versionFile)).trim(); } catch { /* first run */ }
  if (current !== SHIM_VERSION) {
    await mkdir(zdotdir, { recursive: true });
    await mkdir(shimBin, { recursive: true });
    const sshPath = await join(shimBin, 'ssh');
    await writeTextFile(sshPath, SSH_SHIM);
    await writeTextFile(await join(zdotdir, '.zshenv'), zshenv(shimBin));
    await writeTextFile(await join(zdotdir, '.zprofile'), zprofile());
    await writeTextFile(await join(zdotdir, '.zshrc'), zshrc(shimBin));
    await writeTextFile(await join(zdotdir, '.zlogin'), zlogin());
    await Command.create('/bin/zsh', ['-c', `chmod +x '${sshPath}'`]).execute();
    await writeTextFile(versionFile, SHIM_VERSION);
  }
  const hostFile = await join(await homeDir(), '.ssh', 'labspindle-last-ssh-host');
  cached = { zdotdir, shimBin, hostFile };
  return cached;
}

/** The ssh session the terminal is currently connected to (recorded by the
 *  shim wrapper), or null. Remote-backed editors ride this same connection
 *  for reads/writes. */
export async function getRecordedRemote(): Promise<{ host: string; socket: string } | null> {
  if (!isTauri()) return null;
  try {
    const shim = await ensureTerminalShim();
    if (!shim) return null;
    const { readTextFile } = await import('@tauri-apps/plugin-fs');
    return parseHostRecord(await readTextFile(shim.hostFile));
  } catch {
    return null;
  }
}

/** The live session socket for a specific host, or null when the terminal
 *  is not currently connected to that host. */
export async function resolveSocketForHost(host: string): Promise<string | null> {
  const rec = await getRecordedRemote();
  return rec && rec.host === host ? rec.socket : null;
}
