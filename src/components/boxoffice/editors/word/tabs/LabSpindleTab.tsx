// =====================================================================
// BoxOffice Word Editor — LabSpindle Tab (horizontal ribbon layout)
// =====================================================================

import { useStore } from '@/stores';
import { BookOpen, FileText, Package } from 'lucide-react';
import { JOURNAL_OPTIONS, type JournalId } from '../presets/journalFormats';
import { TEMPLATE_OPTIONS, type TemplateId } from '../presets/templates';

interface Props {
  lang: 'en' | 'zh';
  selectedProjectId: number | null;
  setSelectedProjectId: (id: number | null) => void;
  setJournalOpen: (v: boolean) => void;
  setTemplateOpen: (v: boolean) => void;
  onExportBundle: () => void;
}

function RibbonGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 shrink-0">
      <div className="flex items-center gap-1 flex-wrap">{children}</div>
      <p className="text-[9px] font-semibold text-ink-400 uppercase tracking-wide text-center">{title}</p>
    </div>
  );
}

function Divider() {
  return <div className="w-px h-10 bg-[var(--border-color)] shrink-0 mx-1" />;
}

export function LabSpindleTab({
  lang, selectedProjectId, setSelectedProjectId,
  setJournalOpen, setTemplateOpen, onExportBundle,
}: Props) {
  const projects = useStore((s) => s.projects);
  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  const applyJournal = (_id: JournalId) => {
    setJournalOpen(true);
  };

  const applyTemplate = (_id: TemplateId) => {
    setTemplateOpen(true);
  };

  return (
    <div className="px-2 py-1.5 flex items-start gap-1 overflow-x-auto">
      {/* Presets */}
      <RibbonGroup title={lang === 'zh' ? '预设' : 'Presets'}>
        <select className="select w-36 text-xs" onChange={(e) => applyJournal(e.target.value as JournalId)} defaultValue="">
          <option value="" disabled>{lang === 'zh' ? '期刊/基金...' : 'Journal/Grant...'}</option>
          {JOURNAL_OPTIONS.map((j) => (
            <option key={j.id} value={j.id}>{lang === 'zh' ? j.nameZh : j.name}</option>
          ))}
        </select>
        <button onClick={() => setJournalOpen(true)} className="btn-secondary text-xs py-1 px-2"><BookOpen className="w-3.5 h-3.5" /></button>
      </RibbonGroup>

      <Divider />

      {/* Templates */}
      <RibbonGroup title={lang === 'zh' ? '模板' : 'Templates'}>
        <select className="select w-36 text-xs" onChange={(e) => applyTemplate(e.target.value as TemplateId)} defaultValue="">
          <option value="" disabled>{lang === 'zh' ? '选择模板...' : 'Template...'}</option>
          {TEMPLATE_OPTIONS.map((t) => (
            <option key={t.id} value={t.id}>{lang === 'zh' ? t.nameZh : t.name}</option>
          ))}
        </select>
        <button onClick={() => setTemplateOpen(true)} className="btn-secondary text-xs py-1 px-2"><FileText className="w-3.5 h-3.5" /></button>
      </RibbonGroup>

      <Divider />

      {/* Project */}
      <RibbonGroup title={lang === 'zh' ? '项目' : 'Project'}>
        <select
          className="select w-40 text-xs"
          value={selectedProjectId ?? ''}
          onChange={(e) => setSelectedProjectId(e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">{lang === 'zh' ? '无' : 'None'}</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>
        {selectedProject && (
          <span className="text-[10px] text-ink-500">{lang === 'zh' ? '已关联' : 'Linked'}</span>
        )}
      </RibbonGroup>

      <Divider />

      {/* Reproducibility */}
      <RibbonGroup title={lang === 'zh' ? '可重复性' : 'Reproducibility'}>
        <button onClick={onExportBundle} className="btn-secondary text-xs py-1 px-2"><Package className="w-3.5 h-3.5" /> {lang === 'zh' ? '导出包' : 'Export Bundle'}</button>
      </RibbonGroup>
    </div>
  );
}
