// =====================================================================
// BoxOffice Word Editor — Template Dialog
// =====================================================================

import { X, FileText, FlaskConical, ClipboardList } from 'lucide-react';
import type { Editor } from '@tiptap/react';
import { TEMPLATE_OPTIONS, applyTemplate, type TemplateId } from '../presets/templates';

interface Props {
  editor: Editor | null;
  open: boolean;
  onClose: () => void;
  lang: 'en' | 'zh';
}

const ICONS: Record<TemplateId, any> = {
  paper: FileText,
  grant: FlaskConical,
  protocol: ClipboardList,
};

export function TemplateDialog({ editor, open, onClose, lang }: Props) {
  if (!open) return null;

  const select = (id: TemplateId) => {
    applyTemplate(id, editor, lang);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-2xl p-5 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-semibold text-ink-900">{lang === 'zh' ? '从模板新建' : 'New from Template'}</h4>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {TEMPLATE_OPTIONS.map((t) => {
            const Icon = ICONS[t.id];
            return (
              <button
                key={t.id}
                onClick={() => select(t.id)}
                className="card p-4 text-left hover:border-spindle-400 transition-colors"
              >
                <Icon className="w-6 h-6 text-spindle-600 mb-2" />
                <p className="font-semibold text-ink-900 text-sm">{lang === 'zh' ? t.nameZh : t.name}</p>
                <p className="text-xs text-ink-500 mt-1">{lang === 'zh' ? t.descZh : t.desc}</p>
              </button>
            );
          })}
        </div>
        <div className="flex justify-end mt-4">
          <button onClick={onClose} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
        </div>
      </div>
    </div>
  );
}
