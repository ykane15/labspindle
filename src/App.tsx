import { useEffect, useState } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { useStore } from '@/stores';
import { Layout } from '@/components/layout/Layout';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { Projects } from '@/components/projects/Projects';
import { Meetings } from '@/components/meetings/Meetings';
import { Planner } from '@/components/planner/Planner';
import { Career } from '@/components/career/Career';
import { Literature } from '@/components/literature/Literature';
import { Protocols } from '@/components/protocols/Protocols';
import { Settings } from '@/components/settings/Settings';
import { pickSaveFile, pickOpenFile, syncToDisk } from '@/db/persistence';
import { FlaskConical, FolderOpen, FilePlus } from 'lucide-react';

function App() {
  const navigate = useNavigate();
  const init = useStore((s) => s.init);
  const initialized = useStore((s) => s.initialized);
  const theme = useStore((s) => s.settings.theme);
  const lang = useStore((s) => s.settings.language);
  const [error, setError] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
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
  }, [init]);

  useEffect(() => {
    init()
      .then(() => {
        const hasData = localStorage.getItem('labspindle_db');
        const hasFile = localStorage.getItem('labspindle_file_name');
        if (!hasData && !hasFile) {
          setShowWelcome(true);
        }
      })
      .catch((err: any) => {
        console.error('Init failed:', err);
        setError(err?.message || String(err));
      });
  }, [init]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Listen for Tauri menu bar events
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    const setup = async () => {
      try {
        const { listen } = await import('@tauri-apps/api/event');
        unlisten = await listen('menu-event', (event: any) => {
          const payload = event.payload as string;
          switch (payload) {
            case 'file-new':
              pickSaveFile().then((ok) => { if (ok) navigate('/projects'); });
              break;
            case 'file-open':
              pickOpenFile().then((ok) => { if (ok) window.location.reload(); });
              break;
            case 'file-save':
              syncToDisk().then(() => {
                // optional: show toast
              });
              break;
            case 'file-export':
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
              alert('LabSpindle v3.0.0\nLocal-first academic project management');
              break;
            case 'help-docs':
              window.open('https://github.com/ykane/labspindle', '_blank');
              break;
            case 'help-issue':
              window.open('https://github.com/ykane/labspindle/issues', '_blank');
              break;
          }
        });
      } catch {
        // Not running in Tauri — ignore
      }
    };
    setup();
    return () => { if (unlisten) unlisten(); };
  }, [navigate]);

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

  const handleSkip = () => {
    setShowWelcome(false);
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
          <p className="text-ink-600 font-medium">Loading LabSpindle…</p>
        </div>
      </div>
    );
  }

  if (showWelcome) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-ink-900 to-ink-950 p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 text-center">
          <div className="w-16 h-16 bg-spindle-100 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <FlaskConical className="w-8 h-8 text-spindle-600" />
          </div>
          <h1 className="text-2xl font-bold text-ink-900 mb-2">LabSpindle</h1>
          <p className="text-sm text-ink-500 mb-2">Local-first academic project management.<br />Your data belongs to you.</p>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-5 text-left">
            <p className="text-xs text-amber-800 font-medium mb-1">{lang === 'zh' ? '数据存储说明' : 'Where is my data stored?'}</p>
            <ul className="text-[11px] text-amber-700 space-y-1 list-disc list-inside">
              <li>{lang === 'zh' ? '选项 1：保存为 .labspindle 文件到您的电脑（推荐）' : 'Option 1: Save as .labspindle file on your computer (recommended)'}</li>
              <li>{lang === 'zh' ? '选项 2：使用浏览器本地存储（数据在浏览器内，清除浏览器数据会丢失）' : 'Option 2: Use browser local storage (inside browser; clearing browser data will erase it)'}</li>
              <li>{lang === 'zh' ? '导出备份：Settings → Data Management 可随时导出 .db 文件' : 'Export backup: Settings → Data Management to export .db file anytime'}</li>
            </ul>
          </div>

          <div className="space-y-3">
            <button onClick={handleNewFile} className="w-full btn-primary justify-center py-3">
              <FilePlus className="w-4 h-4" />
              {lang === 'zh' ? '创建新的项目文件' : 'Create New Project File'}
            </button>
            <button onClick={handleOpenFile} className="w-full btn-secondary justify-center py-3">
              <FolderOpen className="w-4 h-4" />
              {lang === 'zh' ? '打开已有文件' : 'Open Existing File'}
            </button>
            <button onClick={handleSkip} className="w-full btn-ghost justify-center py-3 text-sm">
              {lang === 'zh' ? '暂不保存文件（使用浏览器存储）' : 'Start Without File (Browser Storage)'}
            </button>
          </div>

          <p className="text-[11px] text-ink-400 mt-5">
            {lang === 'zh'
              ? '您随时可以前往 设置 → 数据管理 导出数据备份。'
              : 'You can always export your data later from Settings → Data Management.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/meetings" element={<Meetings />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/career" element={<Career />} />
        <Route path="/literature" element={<Literature />} />
        <Route path="/protocols" element={<Protocols />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </Layout>
  );
}

export default App;
