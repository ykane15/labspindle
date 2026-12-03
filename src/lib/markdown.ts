// =====================================================================
// Lightweight Markdown → HTML renderer (no dependencies)
// Supports: headings, bold, italic, strikethrough, underline,
//           links, images, lists (ordered & unordered), tables,
//           blockquotes, code blocks, horizontal rules, sup/sub
// =====================================================================

export function renderMarkdown(md: string): string {
  if (!md) return '';
  let html = escapeHtml(md);

  // Whitelisted alignment wrapper: the Align toolbar buttons insert
  // <p align="left|center|right">…</p>. escapeHtml() above escapes ALL raw
  // HTML (security), so restore ONLY this one safe pattern — anything else
  // stays escaped and prints literally.
  html = html.replace(
    /&lt;p align="(left|center|right)"&gt;([\s\S]*?)&lt;\/p&gt;/g,
    '<p class="md-p" style="text-align:$1">$2</p>'
  );

  // Code blocks (must be first to protect content)
  html = html.replace(/```([\s\S]*?)```/g, '<pre class="md-code-block"><code>$1</code></pre>');
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>');

  // Headers
  html = html.replace(/^###### (.+$)/gim, '<h6>$1</h6>');
  html = html.replace(/^##### (.+$)/gim, '<h5>$1</h5>');
  html = html.replace(/^#### (.+$)/gim, '<h4>$1</h4>');
  html = html.replace(/^### (.+$)/gim, '<h3>$1</h3>');
  html = html.replace(/^## (.+$)/gim, '<h2>$1</h2>');
  html = html.replace(/^# (.+$)/gim, '<h1>$1</h1>');

  // Links [text](url)
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="md-link">$1</a>');

  // Images ![alt](url)
  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="md-image" style="max-width:100%;border-radius:4px;" />');

  // Bold & Italic & Strikethrough & Underline
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');
  html = html.replace(/__(.+?)__/g, '<u>$1</u>');

  // Superscript / Subscript
  html = html.replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>');
  html = html.replace(/_\{([^}]+)\}/g, '<sub>$1</sub>');
  html = html.replace(/\^([^\s]+)/g, '<sup>$1</sup>');

  // Horizontal rule
  html = html.replace(/^---+$/gim, '<hr class="md-hr" />');
  html = html.replace(/^\*\*\*+$/gim, '<hr class="md-hr" />');

  // Blockquote
  html = html.replace(/^&gt; (.+$)/gim, '<blockquote class="md-blockquote">$1</blockquote>');

  // Tables
  html = renderTables(html);

  // Ordered lists
  html = renderOrderedLists(html);

  // Unordered lists
  html = renderUnorderedLists(html);

  // Paragraphs (wrap lines that aren't already wrapped)
  html = html.replace(/^(?!<[hluoibp]|<pre|<hr|<blockquote|<img|<table|<ol|<ul|<li)(.+)$/gim, '<p class="md-p">$1</p>');

  // Clean up multiple newlines inside code blocks
  html = html.replace(/<pre class="md-code-block"><code>([\s\S]*?)<\/code><\/pre>/g, (_match, code) => {
    return '<pre class="md-code-block"><code>' + code.replace(/<p class="md-p">/g, '').replace(/<\/p>/g, '\n') + '</code></pre>';
  });

  return html;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderTables(html: string): string {
  const lines = html.split('\n');
  let result: string[] = [];
  let inTable = false;
  let tableRows: string[] = [];

  for (const line of lines) {
    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      inTable = true;
      tableRows.push(line);
    } else if (inTable) {
      result.push(buildTable(tableRows));
      tableRows = [];
      inTable = false;
      result.push(line);
    } else {
      result.push(line);
    }
  }
  if (inTable) {
    result.push(buildTable(tableRows));
  }
  return result.join('\n');
}

function buildTable(rows: string[]): string {
  if (rows.length < 2) return rows.join('\n');
  // Skip separator row (| --- | --- |)
  const dataRows = rows.filter((r) => {
    const stripped = r.replace(/\|/g, '').trim().replace(/[-\s:]/g, '');
    return stripped.length > 0;
  });
  if (dataRows.length === 0) return rows.join('\n');

  let out = '<table class="md-table">';
  dataRows.forEach((row, i) => {
    const cells = row.split('|').slice(1, -1).map((c) => c.trim());
    const tag = i === 0 ? 'th' : 'td';
    out += '<tr>' + cells.map((c) => `<${tag}>${c}</${tag}>`).join('') + '</tr>';
  });
  out += '</table>';
  return out;
}

function renderOrderedLists(html: string): string {
  const lines = html.split('\n');
  let result: string[] = [];
  let inList = false;
  let listItems: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const orderedMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (orderedMatch) {
      inList = true;
      listItems.push(orderedMatch[1]);
    } else if (inList) {
      result.push('<ol class="md-ol">' + listItems.map((item) => `<li>${item}</li>`).join('') + '</ol>');
      listItems = [];
      inList = false;
      result.push(line);
    } else {
      result.push(line);
    }
  }
  if (inList) {
    result.push('<ol class="md-ol">' + listItems.map((item) => `<li>${item}</li>`).join('') + '</ol>');
  }
  return result.join('\n');
}

function renderUnorderedLists(html: string): string {
  const lines = html.split('\n');
  let result: string[] = [];
  let inList = false;
  let listItems: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      inList = true;
      listItems.push(trimmed.slice(2));
    } else if (inList) {
      result.push('<ul class="md-ul">' + listItems.map((item) => `<li>${item}</li>`).join('') + '</ul>');
      listItems = [];
      inList = false;
      result.push(line);
    } else {
      result.push(line);
    }
  }
  if (inList) {
    result.push('<ul class="md-ul">' + listItems.map((item) => `<li>${item}</li>`).join('') + '</ul>');
  }
  return result.join('\n');
}

export function exportProtocolAsHtml(title: string, description: string, steps: { text: string; done: boolean }[], category: string): string {
  const stepList = steps.length > 0
    ? `<ol class="protocol-steps">${steps.map((s, i) => `<li style="text-decoration:${s.done ? 'line-through' : 'none'};opacity:${s.done ? '0.6' : '1'}">${i + 1}. ${s.text}</li>`).join('')}</ol>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(title)} — Protocol</title>
<style>
  body { font-family: Georgia, serif; max-width: 800px; margin: 40px auto; padding: 0 20px; line-height: 1.7; color: #1e293b; }
  h1 { font-size: 28px; border-bottom: 2px solid #0284c7; padding-bottom: 10px; margin-bottom: 20px; }
  h2 { font-size: 22px; margin-top: 30px; }
  h3 { font-size: 18px; }
  h4, h5, h6 { font-size: 16px; margin-top: 20px; }
  .meta { color: #64748b; font-size: 14px; margin-bottom: 24px; }
  .md-code-block { background: #f1f5f9; padding: 12px 16px; border-radius: 8px; overflow-x: auto; font-family: monospace; font-size: 13px; }
  .md-inline-code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-family: monospace; font-size: 13px; }
  .md-table { border-collapse: collapse; width: 100%; margin: 16px 0; }
  .md-table th, .md-table td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
  .md-table th { background: #f8fafc; font-weight: 600; }
  .md-ul, .md-ol { margin: 12px 0; padding-left: 24px; }
  .md-blockquote { border-left: 4px solid #0284c7; padding-left: 16px; margin: 16px 0; color: #475569; }
  .md-link { color: #0284c7; text-decoration: underline; }
  .md-image { max-width: 100%; border-radius: 4px; margin: 12px 0; }
  .md-hr { border: none; border-top: 1px solid #e2e8f0; margin: 24px 0; }
  .protocol-steps { margin: 20px 0; padding-left: 24px; }
  .protocol-steps li { margin: 8px 0; }
  del { text-decoration: line-through; color: #64748b; }
  u { text-decoration: underline; }
  sup, sub { font-size: 75%; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <div class="meta">Category: ${escapeHtml(category || 'Uncategorized')} | Steps: ${steps.length}</div>
  ${renderMarkdown(description)}
  <h2>Procedure Steps</h2>
  ${stepList}
</body>
</html>`;
}

export function exportProtocolAsMarkdown(title: string, description: string, steps: { text: string; done: boolean }[], category: string): string {
  const stepSection = steps.length > 0
    ? '\n## Procedure Steps\n\n' + steps.map((s, i) => `${i + 1}. [${s.done ? 'x' : ' '}] ${s.text}`).join('\n')
    : '';

  return `# ${title}\n\n**Category:** ${category || 'Uncategorized'}\n\n${description}${stepSection}\n`;
}
