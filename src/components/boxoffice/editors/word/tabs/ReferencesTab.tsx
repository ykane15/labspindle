// =====================================================================
// BoxOffice Word Editor — References Tab (horizontal ribbon layout)
// =====================================================================

import { useStore } from '@/stores';
import { Quote, ListEnd, RefreshCw, BookOpen, Brain, ListTree } from 'lucide-react';
import type { Editor } from '@tiptap/react';
import { CITATION_STYLES } from '../citation/styles';

interface Props {
  lang: 'en' | 'zh';
  editor: Editor | null;
  citationStyle: string;
  setCitationStyle: (s: string) => void;
  setCitationOpen: (v: boolean) => void;
  literatureAware: boolean;
  setLiteratureAware: (v: boolean) => void;
  onGenerateReferences?: () => void;
  onRefreshCitations?: () => void;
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

export function ReferencesTab({
  lang,
  editor,
  citationStyle,
  setCitationStyle,
  setCitationOpen,
  literatureAware,
  setLiteratureAware,
  onGenerateReferences,
  onRefreshCitations,
}: Props) {
  const literature = useStore((s) => s.literature);

  return (
    <div className="px-2 py-1.5 flex items-start gap-1 overflow-x-auto">
      {/* Table of Contents */}
      <RibbonGroup title={lang === 'zh' ? '目录' : 'Contents'}>
        <button
          onClick={() => (editor?.commands as any)?.insertTOC?.()}
          disabled={!editor}
          className="btn-secondary text-xs py-1 px-2 disabled:opacity-50"
          title={lang === 'zh' ? '插入自动目录（根据标题 1–3 实时更新）' : 'Insert auto table of contents (live from headings 1–3)'}
        >
          <ListTree className="w-3.5 h-3.5" />
          {lang === 'zh' ? '插入目录' : 'Insert TOC'}
        </button>
      </RibbonGroup>

      <Divider />

      {/* Citations */}
      <RibbonGroup title={lang === 'zh' ? '引用' : 'Citations'}>
        <button
          onClick={() => setCitationOpen(true)}
          disabled={literature.length === 0}
          className="btn-secondary text-xs py-1 px-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Quote className="w-3.5 h-3.5" />
          {lang === 'zh' ? '插入引用' : 'Insert'}
        </button>
        <button
          onClick={onRefreshCitations}
          disabled={!onRefreshCitations}
          className="btn-secondary text-xs py-1 px-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {lang === 'zh' ? '刷新' : 'Refresh'}
        </button>
      </RibbonGroup>

      <Divider />

      {/* Bibliography */}
      <RibbonGroup title={lang === 'zh' ? '参考文献' : 'Bibliography'}>
        <button
          onClick={onGenerateReferences}
          disabled={!onGenerateReferences || literature.length === 0}
          className="btn-secondary text-xs py-1 px-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ListEnd className="w-3.5 h-3.5" />
          {lang === 'zh' ? '生成文献' : 'Generate'}
        </button>
        <div className="flex items-center gap-1">
          <BookOpen className="w-3.5 h-3.5 text-ink-400" />
          <select
            className="select w-28 text-xs"
            value={citationStyle}
            onChange={(e) => setCitationStyle(e.target.value)}
          >
            {CITATION_STYLES.map((s) => (
              <option key={s.id} value={s.id}>
                {lang === 'zh' ? s.nameZh : s.name}
              </option>
            ))}
          </select>
        </div>
      </RibbonGroup>

      <Divider />

      {/* Literature Aware */}
      <RibbonGroup title={lang === 'zh' ? '文献感知' : 'Literature'}>
        <label className="flex items-center gap-1 text-xs text-ink-600 bg-[var(--bg-elevated)] rounded-md px-2 py-1 border border-[var(--border-color)]">
          <input
            type="checkbox"
            checked={literatureAware}
            onChange={(e) => setLiteratureAware(e.target.checked)}
            className="accent-spindle-600"
          />
          <Brain className="w-3.5 h-3.5 text-spindle-500" />
          {lang === 'zh' ? '启用' : 'Enable'}
        </label>
        <span className="text-[10px] text-ink-400">{literature.length} {lang === 'zh' ? '条' : 'items'}</span>
      </RibbonGroup>
    </div>
  );
}
