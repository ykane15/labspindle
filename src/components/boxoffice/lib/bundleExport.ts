// =====================================================================
// BoxOffice — Generic reproducibility bundle export
// =====================================================================

import JSZip from 'jszip';
import type { Protocol, LiteratureNote } from '@/types';

const safeName = (base: string) =>
  base.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 50) || 'document';

function extensionFor(docType: Protocol['docType']): string {
  switch (docType) {
    case 'word': return 'word.json';
    case 'spreadsheet': return 'sheet.json';
    case 'slides': return 'slides.json';
    default: return 'doc.json';
  }
}

function mainFileName(doc: Protocol): string {
  return `${safeName(doc.title)}.${extensionFor(doc.docType)}`;
}

function linkedFileName(doc: Protocol, index: number): string {
  return `linked/${index}_${safeName(doc.title)}.${extensionFor(doc.docType)}`;
}

function extractCitedLiteratureIds(doc: Protocol): number[] {
  const ids: number[] = [];
  if (doc.docType === 'word') {
    try {
      const json = JSON.parse(doc.description) as { content?: unknown[] };
      const walk = (node: unknown) => {
        if (!node || typeof node !== 'object') return;
        const n = node as { type?: string; attrs?: { id?: number }; content?: unknown[] };
        if (n.type === 'citation' && n.attrs?.id != null) {
          ids.push(Number(n.attrs.id));
        }
        if (Array.isArray(n.content)) n.content.forEach(walk);
      };
      walk(json);
    } catch {
      // ignore malformed document JSON
    }
  } else if (doc.docType === 'slides') {
    try {
      const data = JSON.parse(doc.description) as { citations?: number[] };
      if (Array.isArray(data.citations)) {
        data.citations.forEach((id) => ids.push(Number(id)));
      }
    } catch {
      // ignore malformed slides data
    }
  } else if (doc.docType === 'spreadsheet') {
    try {
      const parsed = JSON.parse(doc.description) as { metadata?: { tags?: Record<string, { type?: string; id?: number }> } };
      const tags = parsed.metadata?.tags || {};
      Object.values(tags).forEach((tag) => {
        if (tag.type === 'literature' && tag.id != null) {
          ids.push(Number(tag.id));
        }
      });
    } catch {
      // ignore malformed spreadsheet data
    }
  }
  return ids;
}

function buildReadme(
  doc: Protocol,
  linked: Protocol[],
  refs: LiteratureNote[],
  lang: 'en' | 'zh',
): string {
  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);
  const lines: string[] = [];
  lines.push(`# ${t('LabSpindle Reproducibility Bundle', 'LabSpindle 可重复性包')}`);
  lines.push('');
  lines.push(`**${t('Title', '标题')}:** ${doc.title}`);
  lines.push(`**${t('Type', '类型')}:** ${doc.docType}`);
  lines.push(`**${t('Project ID', '项目 ID')}:** ${doc.projectId ?? t('none', '无')}`);
  lines.push(`**${t('Exported', '导出时间')}:** ${new Date().toISOString()}`);
  lines.push('');

  lines.push(`## ${t('Contents', '内容')}`);
  lines.push(`- ${mainFileName(doc)} — ${t('Main document', '主文档')}`);
  linked.forEach((l, i) => {
    lines.push(`- ${linkedFileName(l, i)} — ${l.title} (${l.docType})`);
  });
  lines.push(`- literature.json / references.txt — ${t('Literature references', '文献引用')}`);
  lines.push('');

  lines.push(`## ${t('Literature', '文献')}`);
  if (refs.length === 0) {
    lines.push(t('No referenced literature.', '无引用文献。'));
  } else {
    refs.forEach((r) => {
      lines.push(`- ${r.title} (${r.authors}, ${r.year})`);
    });
  }
  lines.push('');

  lines.push(
    t(
      'Open this bundle in LabSpindle BoxOffice to continue editing.',
      '在 LabSpindle BoxOffice 中打开此包以继续编辑。',
    ),
  );
  return lines.join('\n');
}

/**
 * Export a reproducibility bundle (ZIP) containing the main document,
 * linked documents from the same project, referenced literature, and a README.
 */
export async function exportReproducibilityBundle(
  doc: Protocol,
  allProtocols: Protocol[],
  literature: LiteratureNote[],
  lang: 'en' | 'zh',
): Promise<Blob> {
  const zip = new JSZip();

  zip.file(
    mainFileName(doc),
    JSON.stringify(
      {
        title: doc.title,
        docType: doc.docType,
        projectId: doc.projectId,
        description: doc.description,
      },
      null,
      2,
    ),
  );

  const linked = allProtocols.filter(
    (p) => p.id !== doc.id && p.projectId === doc.projectId && p.projectId != null,
  );
  linked.forEach((p, i) => {
    zip.file(
      linkedFileName(p, i),
      JSON.stringify(
        {
          title: p.title,
          docType: p.docType,
          projectId: p.projectId,
          description: p.description,
        },
        null,
        2,
      ),
    );
  });

  const citedIds = extractCitedLiteratureIds(doc);
  const projectRefs = literature.filter((l) => l.projectId === doc.projectId);
  const refs = [
    ...projectRefs,
    ...literature.filter(
      (l) => citedIds.includes(l.id) && !projectRefs.some((p) => p.id === l.id),
    ),
  ];

  zip.file('literature.json', JSON.stringify(refs, null, 2));
  zip.file(
    'references.txt',
    refs
      .map((r) => `${r.title} | ${r.authors} | ${r.journal} | ${r.year} | ${r.doi}`)
      .join('\n'),
  );
  zip.file('README.md', buildReadme(doc, linked, refs, lang));

  return zip.generateAsync({ type: 'blob' });
}
