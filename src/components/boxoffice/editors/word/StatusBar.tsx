// =====================================================================
// BoxOffice Word Editor — Status Bar
// =====================================================================

import { useStore } from '@/stores';
import type { Editor } from '@tiptap/react';
import { Type, Languages, Quote, FolderOpen } from 'lucide-react';

interface Props {
  editor: Editor | null;
  lang: 'en' | 'zh';
  selectedProjectId: number | null;
  citationStyle: string;
}

export function StatusBar({ editor, lang, selectedProjectId, citationStyle }: Props) {
  const projects = useStore((s) => s.projects);
  const project = projects.find((p) => p.id === selectedProjectId);
  const words = editor?.storage.characterCount?.words() ?? 0;
  const selectedText = editor?.state.selection.empty
    ? 0
    : editor?.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, ' ').split(/\s+/).filter(Boolean).length ?? 0;

  return (
    <div className="px-4 py-1.5 border-t border-[var(--border-color)] bg-[var(--bg-page)] flex flex-wrap items-center gap-4 text-[11px] text-ink-500 shrink-0">
      <span className="flex items-center gap-1" title={lang === 'zh' ? '字数' : 'Words'}>
        <Type className="w-3 h-3" />
        {lang === 'zh' ? `字数: ${words}` : `${words} words`}
        {selectedText > 0 && <span className="text-spindle-600">({lang === 'zh' ? '选中' : 'selected'} {selectedText})</span>}
      </span>
      <span className="flex items-center gap-1" title={lang === 'zh' ? '语言' : 'Language'}>
        <Languages className="w-3 h-3" />
        {lang === 'zh' ? '中文' : 'English'}
      </span>
      <span className="flex items-center gap-1" title={lang === 'zh' ? '引用格式' : 'Citation style'}>
        <Quote className="w-3 h-3" />
        {citationStyle.toUpperCase()}
      </span>
      {project && (
        <span className="flex items-center gap-1" title={lang === 'zh' ? '关联项目' : 'Linked project'}>
          <FolderOpen className="w-3 h-3" />
          {project.title}
        </span>
      )}
    </div>
  );
}
