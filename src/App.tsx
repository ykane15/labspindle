import { useEffect, useState } from 'react';
import { Routes, Route, useNavigate, Navigate } from 'react-router-dom';
import { useStore } from '@/stores';
import { Layout } from '@/components/layout/Layout';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { Projects } from '@/components/projects/Projects';
import { Schedule } from '@/components/schedule/Schedule';
import { Literature } from '@/components/literature/Literature';
import { BoxOffice } from '@/components/boxoffice/BoxOffice';
import { AIChat } from '@/components/ai/AIChat';
import { Settings } from '@/components/settings/Settings';
import { AboutModal } from '@/components/about/AboutModal';
import { KeyboardShortcuts } from '@/components/about/KeyboardShortcuts';
import { DetachedEditor } from '@/components/boxoffice/DetachedEditor';
import { pickSaveFile, pickOpenFile } from '@/db/persistence';
import { loadFileBackedDocument } from '@/lib/labdoc';
import { isKnownExtension } from '@/lib/fileFormats';
import { FlaskConical, FolderOpen, FilePlus } from 'lucide-react';
import { useDetachedWindow, useDetachedMainSync } from '@/lib/detachedWindow';

async function openExternal(url: string) {
  try {
    const { open } = await import('@tauri-apps/plugin-shell');
    await open(url);
  } catch {
    window.open(url, '_blank');
  }
}

function App() {
  const navigate = useNavigate();
  const init = useStore((s) => s.init);
  const initialized = useStore((s) => s.initialized);
  const theme = useStore((s) => s.settings.theme);
  const lang = useStore((s) => s.settings.language);
  const setSidebarCollapsed = useStore((s) => s.setSidebarCollapsed);
  const sidebarCollapsed = useStore((s) => s.sidebarCollapsed);
  const updateSettings = useStore((s) => s.updateSettings);
  const addFileBackedProtocol = useStore((s) => s.addFileBackedProtocol);
  const setPendingFileOpen = useStore((s) => s.setPendingFileOpen);
  const [error, setError] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const { isDetached, ready: detachedReady, doc: detachedDoc, fileContent: detachedFileContent, error: detachedError } = useDetachedWindow();
  const pendingDetachedReturn = useStore((s) => s.pendingDetachedReturn);
  useDetachedMainSync();

  useEffect(() => {
    if (pendingDetachedReturn && !isDetached) {
      navigate('/protocols');
    }
  }, [pendingDetachedReturn, isDetached, navigate]);

  useEffect(() => {
    if (isDetached) return;
    init()
      .then(() => {
        const hasData = localStorage.getItem('labspindle_db');
        const hasFile = localStorage.getItem('labspindle_file_path') || localStorage.getItem('labspindle_file_name');
        if (!hasData && !hasFile) {
          setShowWelcome(true);
        }
      })
      .catch((err: any) => {
        console.error('Init failed:', err);
        setError(err?.message || String(err));
      });
  }, [init, isDetached]);

  useEffect(() => {
    if (theme === 'system') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
  }, [theme]);

  // Listen for Tauri menu bar events
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    const setup = async () => {
      try {
        const { listen } = await import('@tauri-apps/api/event');
        unlisten = await listen('menu-event', async (event: any) => {
          const payload = event.payload as string;
          switch (payload) {
            case 'file-new':
              pickSaveFile().then((ok) => { if (ok) navigate('/projects'); });
              break;
            case 'file-open':
              pickOpenFile().then((ok) => { if (ok) window.location.reload(); });
              break;
            case 'file-save':
              {
                const { emit } = await import('@tauri-apps/api/event');
                await emit('editor-save', {});
              }
              break;
            case 'file-save-as':
              {
                const { emit } = await import('@tauri-apps/api/event');
                await emit('editor-save-as', {});
              }
              break;
            case 'file-export':
              navigate('/settings');
              break;
            case 'file-prefs':
              navigate('/settings');
              break;
            case 'edit-find':
              break;
            case 'theme-light':
              updateSettings({ theme: 'light' });
              break;
            case 'theme-dark':
              updateSettings({ theme: 'dark' });
              break;
            case 'theme-system':
              updateSettings({ theme: 'system' });
              break;
            case 'view-sidebar':
              setSidebarCollapsed(!sidebarCollapsed);
              break;
            case 'view-dashboard':
              navigate('/');
              break;
            case 'view-projects':
              navigate('/projects');
              break;
            case 'view-schedule':
              navigate('/schedule');
              break;
            case 'view-literature':
              navigate('/literature');
              break;
            case 'view-protocols':
              navigate('/protocols');
              break;
            case 'view-settings':
              navigate('/settings');
              break;
            case 'zoom-in':
              document.body.style.zoom = String(parseFloat(document.body.style.zoom || '1') + 0.1);
              break;
            case 'zoom-out':
              document.body.style.zoom = String(Math.max(0.5, parseFloat(document.body.style.zoom || '1') - 0.1));
              break;
            case 'zoom-reset':
              document.body.style.zoom = '1';
              break;
            case 'help-about':
              setShowAbout(true);
              break;
            case 'help-docs':
              openExternal('https://github.com/ykane15/labspindle#readme');
              break;
            case 'help-shortcuts':
              setShowShortcuts(true);
              break;
            case 'help-updates':
              openExternal('https://github.com/ykane15/labspindle/releases');
              break;
            case 'help-release':
              openExternal('https://github.com/ykane15/labspindle/releases');
              break;
            case 'help-issue':
              openExternal('https://github.com/ykane15/labspindle/issues');
              break;
          }
        });
      } catch {
        // Not running in Tauri — ignore
      }
    };
    setup();
    return () => { if (unlisten) unlisten(); };
  }, [navigate, sidebarCollapsed, updateSettings, setSidebarCollapsed]);

  // Handle macOS Finder / file-association open events.
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    const setup = async () => {
      try {
        const { listen } = await import('@tauri-apps/api/event');
        unlisten = await listen('open-files', async (event: any) => {
          // Accept every file association registered in tauri.conf.json:
          // standard BoxOffice formats plus legacy .labdoc containers.
          const paths = (event.payload as string[]).filter((p) => {
            const ext = p.split('.').pop()?.toLowerCase() || '';
            return ext === 'labdoc' || isKnownExtension(ext);
          });
          if (paths.length === 0) return;
          const path = paths[0];
          try {
            const { protocol } = await loadFileBackedDocument(path);
            addFileBackedProtocol(protocol, path);
            setPendingFileOpen(path);
            navigate('/protocols');
          } catch (err) {
            console.error('Failed to open associated file:', err);
          }
        });
        // Tell the Rust side the listener is up so it can flush file-open
        // events that arrived during cold start (RunEvent::Opened fires
        // before the webview is ready).
        const { emit } = await import('@tauri-apps/api/event');
        await emit('frontend-ready');
      } catch {
        // Not running in Tauri — ignore
      }
    };
    setup();
    return () => { if (unlisten) unlisten(); };
  }, [addFileBackedProtocol, setPendingFileOpen, navigate]);

  const handleNewFile = async () => {
    const ok = await pickSaveFile();
    if (ok) setShowWelcome(false);
  };

  const handleOpenFile = async () => {
    const ok = await pickOpenFile();
    if (ok) {
      setShowWelcome(false);
      window.location.reload();
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink-50 p-4">
        <div className="text-center max-w-md">
          <p className="text-red-600 font-semibold text-lg mb-2">Failed to start LabSpindle</p>
          <p className="text-ink-500 text-sm mb-4">{error}</p>
          <button onClick={() => { setError(null); window.location.reload(); }} className="btn-primary">Retry</button>
        </div>
      </div>
    );
  }

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-spindle-200 border-t-spindle-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-ink-600 font-medium">Loading LabSpindle...</p>
        </div>
      </div>
    );
  }

  if (isDetached) {
    if (detachedError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-ink-50 p-4">
          <div className="text-center max-w-md">
            <p className="text-red-600 font-semibold text-lg mb-2">Detached window failed</p>
            <p className="text-ink-500 text-sm mb-4">{detachedError}</p>
          </div>
        </div>
      );
    }
    if (!detachedReady || !detachedDoc) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-ink-50">
          <div className="text-center">
            <div className="w-10 h-10 border-4 border-spindle-200 border-t-spindle-600 rounded-full animate-spin mx-auto mb-4" />
            <p className="text-ink-600 font-medium">Loading document...</p>
          </div>
        </div>
      );
    }
    return <DetachedEditor doc={detachedDoc} fileContent={detachedFileContent} />;
  }

  if (showWelcome) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-ink-900 to-ink-950 p-4">
        <div className="bg-[var(--bg-card)] rounded-2xl shadow-2xl w-full max-w-md p-8 text-center">
          <div className="w-16 h-16 bg-[var(--primary-soft)] rounded-2xl flex items-center justify-center mx-auto mb-5">
            <FlaskConical className="w-8 h-8 text-[var(--primary)]" />
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-2">LabSpindle</h1>
          <p className="text-sm text-[var(--text-muted)] mb-6">Local-first academic project management.<br />Your data belongs to you.</p>

          {/* Data Storage Explanation */}
          <div className="bg-[var(--bg-elevated)] rounded-xl p-3 mb-5 text-left">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {lang === 'zh'
                ? '您的数据存储在本地。建议保存为 .labspindle 文件到您的电脑，数据完全属于您；也可以随时从设置 → 数据管理导出备份。'
                : 'Your data is stored locally. We recommend saving it as a .labspindle file on your computer so it belongs entirely to you, and you can export a backup anytime from Settings → Data Management.'}
            </p>
          </div>

          <div className="space-y-3">
            <button onClick={handleNewFile} className="w-full btn-primary justify-center py-3">
              <FilePlus className="w-4 h-4" />
              {lang === 'zh' ? '创建新项目文件' : 'Create New Project File'}
            </button>
            <button onClick={handleOpenFile} className="w-full btn-secondary justify-center py-3">
              <FolderOpen className="w-4 h-4" />
              {lang === 'zh' ? '打开已有文件' : 'Open Existing File'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/schedule" element={<Schedule />} />
          <Route path="/meetings" element={<Navigate to="/schedule" replace />} />
          <Route path="/planner" element={<Navigate to="/schedule" replace />} />
          <Route path="/career" element={<Navigate to="/schedule" replace />} />
          <Route path="/literature" element={<Literature />} />
          <Route path="/protocols" element={<BoxOffice />} />
          <Route path="/ai" element={<AIChat lang={lang} />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </Layout>

      <AboutModal open={showAbout} onClose={() => setShowAbout(false)} lang={lang} />
      <KeyboardShortcuts open={showShortcuts} onClose={() => setShowShortcuts(false)} lang={lang} />
    </>
  );
}

export default App;
