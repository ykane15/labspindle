import { X, FlaskConical, ExternalLink } from 'lucide-react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'en' | 'zh';
}

export function AboutModal({ open, onClose, lang }: AboutModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="bg-[var(--bg-card)] rounded-2xl shadow-2xl w-full max-w-sm p-8 text-center relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-16 h-16 bg-[var(--primary-soft)] rounded-2xl flex items-center justify-center mx-auto mb-4">
          <FlaskConical className="w-8 h-8 text-[var(--primary)]" />
        </div>

        <h2 className="text-xl font-bold text-[var(--text-primary)] mb-1">LabSpindle</h2>
        <p className="text-sm text-[var(--primary)] font-medium mb-4">v1.0.0</p>

        <div className="bg-[var(--bg-elevated)] rounded-lg p-3 mb-4 text-left">
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {lang === 'zh'
              ? 'LabSpindle 是一款本地优先的学术研究项目管理工具。您的数据完全存储在您的设备上，无需注册账户，无需联网。'
              : 'LabSpindle is a local-first academic project management tool. Your data stays entirely on your device. No account required. No cloud dependency.'}
          </p>
        </div>

        <div className="space-y-2 mb-5 text-left">
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--text-muted)]">{lang === 'zh' ? '许可证' : 'License'}</span>
            <span className="font-medium text-[var(--text-primary)]">MIT</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--text-muted)]">{lang === 'zh' ? '构建' : 'Built with'}</span>
            <span className="font-medium text-[var(--text-primary)]">Tauri + React + SQLite</span>
          </div>
        </div>

        <div className="flex justify-center gap-3">
          <a
            href="https://github.com/ykane15/labspindle"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-[var(--primary)] hover:text-[var(--primary-hover)] font-medium"
          >
            GitHub <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="https://github.com/ykane15/labspindle/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-[var(--primary)] hover:text-[var(--primary-hover)] font-medium"
          >
            {lang === 'zh' ? '报告问题' : 'Report Issue'} <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
