// =====================================================================
// BoxOffice — Terminal: SSH connect popover
//
// Types (and runs) an ssh command in the active terminal — with optional
// X11 forwarding. Suggests Host aliases from ~/.ssh/config as chips.
// When X11 is enabled it checks for XQuartz and offers to start it.
// =====================================================================

import { useEffect, useState } from 'react';
import { Network, X } from 'lucide-react';
import { buildConnectCommand } from '@/lib/remoteFs';

interface Props {
  lang: 'en' | 'zh';
  onConnect: (command: string, host: string) => void;
  onClose: () => void;
}

export function SshConnect({ lang, onConnect, onClose }: Props) {
  const zh = lang === 'zh';
  const [host, setHost] = useState('');
  const [x11, setX11] = useState(false);
  const [hosts, setHosts] = useState<string[]>([]);
  const [xquartz, setXquartz] = useState<boolean | null>(null);

  // Suggest Host aliases from ~/.ssh/config (read-only, local only).
  useEffect(() => {
    (async () => {
      try {
        const { homeDir, join } = await import('@tauri-apps/api/path');
        const { readTextFile } = await import('@tauri-apps/plugin-fs');
        const cfg = await readTextFile(await join(await homeDir(), '.ssh', 'config'));
        const found = new Set<string>();
        for (const line of cfg.split('\n')) {
          const m = line.match(/^\s*Host\s+(.+)$/i);
          if (m) {
            m[1].split(/\s+/).forEach((h) => {
              if (h && !/[*?]/.test(h)) found.add(h);
            });
          }
        }
        setHosts([...found].slice(0, 8));
      } catch { /* no ssh config — no chips */ }
    })();
  }, []);

  // Check for XQuartz when X11 is requested.
  useEffect(() => {
    if (!x11) return;
    (async () => {
      try {
        const { Command } = await import('@tauri-apps/plugin-shell');
        const r = await Command.create('/bin/zsh', [
          '-c',
          'test -d /Applications/Utilities/XQuartz.app -o -d /Applications/XQuartz.app',
        ]).execute();
        setXquartz(r.code === 0);
      } catch {
        setXquartz(null);
      }
    })();
  }, [x11]);

  const connect = async () => {
    const h = host.trim();
    if (!h) return;
    if (x11 && xquartz) {
      try {
        const { Command } = await import('@tauri-apps/plugin-shell');
        // via zsh (already in the spawn scope) — a dedicated /usr/bin/open
        // scope entry proved unreliable
        await Command.create('/bin/zsh', ['-c', 'open -a XQuartz']).execute();
      } catch { /* best effort — ssh will still run */ }
    }
    // ControlMaster options let the file sidebar reuse this connection's
    // auth for remote browsing (15 min persist)
    onConnect(buildConnectCommand(h, x11), h);
  };

  return (
    <div className="w-80 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] shadow-lg overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--border-color)]">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-primary)]">
          <Network className="w-3.5 h-3.5" /> {zh ? 'SSH 连接' : 'SSH connect'}
        </span>
        <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="p-3 space-y-2">
        <input
          className="input w-full text-xs py-1.5 font-mono"
          placeholder={zh ? 'user@服务器 或 ssh 别名' : 'user@server or ssh alias'}
          value={host}
          onChange={(e) => setHost(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void connect(); }}
          autoFocus
        />
        {hosts.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {hosts.map((h) => (
              <button
                key={h}
                onClick={() => setHost(h)}
                className="px-1.5 py-0.5 rounded border border-[var(--border-color)] text-[10px] font-mono text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                title={zh ? '使用此主机' : 'Use this host'}
              >
                {h}
              </button>
            ))}
          </div>
        )}
        <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
          <input type="checkbox" checked={x11} onChange={(e) => setX11(e.target.checked)} className="accent-[var(--primary)]" />
          {zh ? 'X11 转发（-X，远程图形界面）' : 'X11 forwarding (-X, remote GUI windows)'}
        </label>
        {x11 && xquartz === true && (
          <p className="text-[11px]" style={{ color: 'var(--cat-emerald)' }}>
            {zh ? '已检测到 XQuartz — 连接时将自动启动。' : 'XQuartz found — it will be started for you.'}
          </p>
        )}
        {x11 && xquartz === false && (
          <p className="text-[11px]" style={{ color: 'var(--warning)' }}>
            {zh
              ? '未安装 XQuartz — ssh -X 可以连接，但远程图形窗口无法显示。'
              : 'XQuartz not installed — ssh -X connects, but remote GUI windows cannot display.'}
          </p>
        )}
        <div className="flex justify-end pt-1">
          <button onClick={() => void connect()} disabled={!host.trim()} className="btn-primary text-xs py-1 px-3 disabled:opacity-40">
            {zh ? '连接' : 'Connect'}
          </button>
        </div>
      </div>
    </div>
  );
}
