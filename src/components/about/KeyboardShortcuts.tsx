import { X } from 'lucide-react';

interface KeyboardShortcutsProps {
  open: boolean;
  onClose: () => void;
  lang: 'en' | 'zh';
}

const SHORTCUTS = [
  { keys: ['Cmd/Ctrl', 'N'], action: 'New Project', actionZh: '新建项目' },
  { keys: ['Cmd/Ctrl', 'O'], action: 'Open File', actionZh: '打开文件' },
  { keys: ['Cmd/Ctrl', 'S'], action: 'Save', actionZh: '保存' },
  { keys: ['Cmd/Ctrl', 'Shift', 'S'], action: 'Save As…', actionZh: '另存为…' },
  { keys: ['Cmd/Ctrl', ','], action: 'Preferences', actionZh: '偏好设置' },
  { keys: ['Cmd/Ctrl', 'F'], action: 'Find', actionZh: '查找' },
  { keys: ['Cmd/Ctrl', 'B'], action: 'Toggle Sidebar', actionZh: '切换侧边栏' },
  { keys: ['Cmd/Ctrl', 'R'], action: 'Reload', actionZh: '重新加载' },
  { keys: ['Cmd/Ctrl', '+'], action: 'Zoom In', actionZh: '放大' },
  { keys: ['Cmd/Ctrl', '-'], action: 'Zoom Out', actionZh: '缩小' },
  { keys: ['Cmd/Ctrl', '0'], action: 'Reset Zoom', actionZh: '重置缩放' },
  { keys: ['Cmd/Ctrl', 'W'], action: 'Close Window', actionZh: '关闭窗口' },
];

export function KeyboardShortcuts({ open, onClose, lang }: KeyboardShortcutsProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="bg-[var(--bg-card)] rounded-2xl shadow-2xl w-full max-w-md p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-lg font-bold text-[var(--text-primary)] mb-4">
          {lang === 'zh' ? '键盘快捷键' : 'Keyboard Shortcuts'}
        </h2>

        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
          {SHORTCUTS.map((s, i) => (
            <div key={i} className="flex items-center justify-between py-1.5 border-b border-[var(--border-color)] last:border-0">
              <span className="text-sm text-[var(--text-secondary)]">
                {lang === 'zh' ? s.actionZh : s.action}
              </span>
              <div className="flex items-center gap-1">
                {s.keys.map((k, j) => (
                  <span key={j} className="kbd">
                    {k}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
