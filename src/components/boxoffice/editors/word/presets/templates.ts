// =====================================================================
// BoxOffice Word Editor — Document Templates
// =====================================================================

import type { Editor } from '@tiptap/react';

export type TemplateId = 'paper' | 'grant' | 'protocol';

function heading(level: number, text: string, lang: 'en' | 'zh') {
  return {
    type: 'heading',
    attrs: { level },
    content: [{ type: 'text', text: lang === 'zh' ? text.split(' / ')[1] || text : text.split(' / ')[0] || text }],
  };
}

function paragraph(text: string) {
  return {
    type: 'paragraph',
    content: [{ type: 'text', text }],
  };
}

export function applyTemplate(id: TemplateId, editor: Editor | null, lang: 'en' | 'zh'): object {
  let json: object;

  if (id === 'paper') {
    json = {
      type: 'doc',
      content: [
        heading(1, 'Title / 标题', lang),
        paragraph(lang === 'zh' ? '在此输入标题...' : 'Enter title here...'),
        heading(2, 'Abstract / 摘要', lang),
        paragraph(lang === 'zh' ? '在此输入摘要...' : 'Enter abstract here...'),
        heading(2, 'Introduction / 引言', lang),
        paragraph(''),
        heading(2, 'Methods / 方法', lang),
        paragraph(''),
        heading(2, 'Results / 结果', lang),
        paragraph(''),
        heading(2, 'Discussion / 讨论', lang),
        paragraph(''),
        heading(2, 'References / 参考文献', lang),
        paragraph(''),
      ],
    };
  } else if (id === 'grant') {
    json = {
      type: 'doc',
      content: [
        heading(1, 'Specific Aims / 具体目标', lang),
        paragraph(''),
        heading(2, 'Significance / 意义', lang),
        paragraph(''),
        heading(2, 'Innovation / 创新点', lang),
        paragraph(''),
        heading(2, 'Approach / 研究方案', lang),
        paragraph(''),
        heading(2, 'Timeline / 时间线', lang),
        paragraph(''),
        heading(2, 'Budget / 预算', lang),
        paragraph(''),
      ],
    };
  } else {
    json = {
      type: 'doc',
      content: [
        heading(1, 'Protocol / 实验方案', lang),
        paragraph(lang === 'zh' ? '方案名称：' : 'Protocol name:'),
        heading(2, 'Objectives / 目标', lang),
        paragraph(''),
        heading(2, 'Materials / 材料', lang),
        paragraph(''),
        heading(2, 'Procedure / 步骤', lang),
        paragraph(''),
        heading(2, 'Safety / 安全', lang),
        paragraph(''),
        heading(2, 'Notes / 备注', lang),
        paragraph(''),
      ],
    };
  }

  editor?.commands.setContent(json);
  return json;
}

export const TEMPLATE_OPTIONS: { id: TemplateId; name: string; nameZh: string; desc: string; descZh: string }[] = [
  {
    id: 'paper',
    name: 'Scientific Paper',
    nameZh: '科研论文',
    desc: 'Abstract, Introduction, Methods, Results, Discussion, References',
    descZh: '摘要、引言、方法、结果、讨论、参考文献',
  },
  {
    id: 'grant',
    name: 'Grant Proposal',
    nameZh: '基金申请',
    desc: 'Specific Aims, Significance, Approach, Timeline, Budget',
    descZh: '具体目标、意义、研究方案、时间线、预算',
  },
  {
    id: 'protocol',
    name: 'Lab Protocol',
    nameZh: '实验方案',
    desc: 'Objectives, Materials, Procedure, Safety, Notes',
    descZh: '目标、材料、步骤、安全、备注',
  },
];
