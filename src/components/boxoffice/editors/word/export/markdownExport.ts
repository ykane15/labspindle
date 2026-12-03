// =====================================================================
// BoxOffice Word Editor — Markdown Export
// =====================================================================

export function exportMarkdown(editorJson: any): string {
  if (!editorJson || !editorJson.content) return '';
  return editorJson.content.map(nodeToMd).join('\n\n');
}

function getMarkAttrs(marks: any[] = []) {
  const has = (t: string) => marks.some((m) => m.type === t);
  const ts = marks.find((m) => m.type === 'textStyle')?.attrs || {};
  return {
    bold: has('bold'),
    italic: has('italic'),
    strike: has('strike'),
    code: has('code'),
    color: ts.color,
    highlight: marks.find((m) => m.type === 'highlight')?.attrs?.color,
  };
}

function inlineToMd(nodes: any[]): string {
  return nodes
    .map((n) => {
      if (n.type === 'text') {
        const attrs = getMarkAttrs(n.marks);
        let t = n.text || '';
        if (attrs.code) t = `\`${t}\``;
        if (attrs.bold) t = `**${t}**`;
        if (attrs.italic) t = `*${t}*`;
        if (attrs.strike) t = `~~${t}~~`;
        return t;
      }
      if (n.type === 'hardBreak') return '\n';
      if (n.type === 'image') return `![${n.attrs?.alt || ''}](${n.attrs?.src || ''})`;
      if (n.type === 'citation') return `[${n.attrs?.literatureId ?? '?'}]`;
      return '';
    })
    .join('');
}

function nodeToMd(node: any): string {
  if (node.type === 'paragraph') {
    const align = node.attrs?.textAlign;
    let text = inlineToMd(node.content || []);
    if (align === 'center') text = `<div align="center">${text}</div>`;
    if (align === 'right') text = `<div align="right">${text}</div>`;
    return text;
  }
  if (node.type === 'heading') {
    return `${'#'.repeat(Math.min(6, node.attrs?.level || 1))} ${inlineToMd(node.content || [])}`;
  }
  if (node.type === 'bulletList') {
    return (node.content || []).map(nodeToMd).join('\n');
  }
  if (node.type === 'orderedList') {
    return (node.content || [])
      .map((li: any, i: number) => `${i + 1}. ${inlineToMd(li.content?.[0]?.content || [])}`)
      .join('\n');
  }
  if (node.type === 'taskList') {
    return (node.content || [])
      .map((li: any) => `- [${li.attrs?.checked ? 'x' : ' '}] ${inlineToMd(li.content?.[0]?.content || [])}`)
      .join('\n');
  }
  if (node.type === 'listItem') {
    return `- ${inlineToMd(node.content?.[0]?.content || [])}`;
  }
  if (node.type === 'blockquote') {
    return (node.content || [])
      .map((n: any) => `> ${nodeToMd(n)}`)
      .join('\n');
  }
  if (node.type === 'codeBlock') {
    const lang = node.attrs?.language || '';
    return `\`\`\`${lang}\n${node.content?.map((n: any) => n.text).join('') || ''}\n\`\`\``;
  }
  if (node.type === 'horizontalRule') return '---';
  if (node.type === 'table') {
    // Simple markdown table; assumes first row is header.
    const rows = (node.content || []).map((tr: any) =>
      (tr.content || []).map((tc: any) => inlineToMd((tc.content?.[0]?.content) || []))
    );
    if (rows.length === 0) return '';
    const header = rows[0];
    const separator = header.map(() => '---');
    return [header.join(' | '), separator.join(' | '), ...rows.slice(1).map((r: string[]) => r.join(' | '))].join('\n');
  }
  return '';
}
