import { useState, useRef } from 'react';
import { useStore } from '@/stores';
import type { Protocol } from '@/types';
import { uid } from '@/lib/utils';
import { renderMarkdown, exportProtocolAsHtml, exportProtocolAsMarkdown } from '@/lib/markdown';
import {
  Plus, X, Trash2, FlaskConical, Eye, EyeOff, FileDown, Printer,
  Bold, Italic, Heading, List, ListOrdered, Table, Code, Strikethrough,
  Underline, Link, Quote, Minus, Superscript, Subscript, FolderOpen,
  FileText, CheckCircle2
} from 'lucide-react';

export function Protocols() {
  const protocols = useStore((s) => s.protocols);
  const addProtocol = useStore((s) => s.addProtocol);
  const updateProtocol = useStore((s) => s.updateProtocol);
  const deleteProtocol = useStore((s) => s.deleteProtocol);
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Protocol | null>(null);
  const [search, setSearch] = useState('');

  const filtered = protocols.filter((p) =>
    p.title.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase()) ||
    p.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-ink-900">
            {lang === 'zh' ? '实验协议' : 'Protocols'}
          </h2>
          <p className="text-sm text-ink-500 mt-1">
            {lang === 'zh' ? '编写、导入和导出实验方案 (Markdown)' : 'Write, import & export experimental protocols (Markdown)'}
          </p>
        </div>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary shrink-0">
          <Plus className="w-4 h-4" />
          {lang === 'zh' ? '新协议' : 'New Protocol'}
        </button>
      </div>

      <div className="mb-4">
        <input
          className="input max-w-md"
          placeholder={lang === 'zh' ? '搜索协议...' : 'Search protocols...'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="card p-8 text-center">
          <FlaskConical className="w-10 h-10 text-spindle-400 mx-auto mb-3" />
          <p className="text-ink-500">{lang === 'zh' ? '暂无协议' : 'No protocols yet'}</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((p) => {
            const done = p.steps.filter((s) => s.done).length;
            return (
              <div
                key={p.id}
                onClick={() => { setEditing(p); setShowForm(true); }}
                className="card p-5 hover:border-spindle-300 cursor-pointer transition-colors"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h4 className="font-semibold text-ink-900">{p.title}</h4>
                  {p.category && <span className="badge bg-ink-100 text-ink-600 text-[10px]">{p.category}</span>}
                </div>
                <p className="text-sm text-ink-500 line-clamp-2 mb-2">{p.description.replace(/[#*_`]/g, '').slice(0, 120)}</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 bg-ink-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-spindle-500" style={{ width: `${p.steps.length > 0 ? (done / p.steps.length) * 100 : 0}%` }} />
                  </div>
                  <span className="text-xs text-ink-400">{done}/{p.steps.length}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <ProtocolForm
          initial={editing}
          onSave={(p) => {
            if (editing) updateProtocol(editing.id, p);
            else addProtocol(p as any);
            setShowForm(false);
            setEditing(null);
          }}
          onDelete={editing ? (id) => { deleteProtocol(id); setShowForm(false); setEditing(null); } : undefined}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      )}
    </div>
  );
}

function ProtocolForm({ initial, onSave, onDelete, onClose }: {
  initial: Protocol | null;
  onSave: (p: Partial<Protocol>) => void;
  onDelete?: (id: number) => void;
  onClose: () => void;
}) {
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [f, setF] = useState<Protocol>(
    initial || { id: 0, title: '', description: '', steps: [], category: '', tags: [], projectId: null, createdAt: '' }
  );
  const [showPreview, setShowPreview] = useState(true);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addStep = () => setF({ ...f, steps: [...f.steps, { id: uid(), text: '', done: false }] });
  const setStep = (id: number, text: string) => setF({ ...f, steps: f.steps.map((x) => x.id === id ? { ...x, text } : x) });
  const toggleStep = (id: number) => setF({ ...f, steps: f.steps.map((x) => x.id === id ? { ...x, done: !x.done } : x) });

  const insertMd = (before: string, after: string = '') => {
    const el = document.getElementById('protocol-md') as HTMLTextAreaElement;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const text = f.description;
    const selected = text.slice(start, end);
    const newText = text.slice(0, start) + before + (selected || '') + after + text.slice(end);
    setF({ ...f, description: newText });
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + (selected || '').length);
    }, 0);
  };


  const [showTableEditor, setShowTableEditor] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [tableCells, setTableCells] = useState<string[][]>([]);

  const openTableEditor = () => {
    setTableRows(3);
    setTableCols(3);
    setTableCells([
      ['Header 1', 'Header 2', 'Header 3'],
      ['', '', ''],
      ['', '', ''],
    ]);
    setShowTableEditor(true);
  };

  const updateTableCell = (r: number, c: number, val: string) => {
    setTableCells((prev) => {
      const next = prev.map((row) => [...row]);
      next[r][c] = val;
      return next;
    });
  };

  const addTableRow = () => {
    setTableCells((prev) => [...prev, Array(tableCols).fill('')]);
    setTableRows((n) => n + 1);
  };

  const removeTableRow = () => {
    if (tableRows <= 2) return;
    setTableCells((prev) => prev.slice(0, -1));
    setTableRows((n) => n - 1);
  };

  const addTableCol = () => {
    setTableCells((prev) => prev.map((row) => [...row, '']));
    setTableCols((n) => n + 1);
  };

  const removeTableCol = () => {
    if (tableCols <= 2) return;
    setTableCells((prev) => prev.map((row) => row.slice(0, -1)));
    setTableCols((n) => n - 1);
  };

  const insertTableFromEditor = () => {
    if (tableCells.length === 0) return;
    const rows = tableCells.map((row) => '| ' + row.join(' | ') + ' |').join('\n');
    const sep = '| ' + Array(tableCols).fill('------').join(' | ') + ' |';
    const md = '\n' + rows.split('\n')[0] + '\n' + sep + '\n' + rows.split('\n').slice(1).join('\n') + '\n';
    insertMd(md, '');
    setShowTableEditor(false);
  };

  const insertLink = () => {
    const url = prompt(lang === 'zh' ? '链接地址:' : 'URL:', 'https://');
    if (!url) return;
    const el = document.getElementById('protocol-md') as HTMLTextAreaElement;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const text = f.description;
    const selected = text.slice(start, end) || (lang === 'zh' ? '链接文字' : 'link text');
    const newText = text.slice(0, start) + `[${selected}](${url})` + text.slice(end);
    setF({ ...f, description: newText });
    setTimeout(() => { el.focus(); el.setSelectionRange(start, start + selected.length + url.length + 4); }, 0);
  };

  const showExportNotice = (msg: string) => {
    setExportNotice(msg);
    setTimeout(() => setExportNotice(null), 4000);
  };

  const handleExportHtml = () => {
    const html = exportProtocolAsHtml(f.title, f.description, f.steps, f.category);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const filename = `${f.title.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 50) || 'protocol'}.html`;
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showExportNotice(lang === 'zh' ? `已下载: ${filename}` : `Downloaded: ${filename}`);
  };

  const handleExportMarkdown = () => {
    const md = exportProtocolAsMarkdown(f.title, f.description, f.steps, f.category);
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const filename = `${f.title.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 50) || 'protocol'}.md`;
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showExportNotice(lang === 'zh' ? `已下载: ${filename}` : `Downloaded: ${filename}`);
  };

  const handlePrint = () => {
    const html = exportProtocolAsHtml(f.title, f.description, f.steps, f.category);
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    setTimeout(() => win.print(), 300);
  };

  const handleOpenFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      // If it's HTML, try to extract body content
      if (file.name.endsWith('.html') || file.name.endsWith('.htm')) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(text, 'text/html');
        // Try to extract title
        const title = doc.querySelector('h1')?.textContent || file.name.replace(/\.html?$/i, '');
        // Extract body content, convert basic HTML back to markdown-ish
        let body = doc.body.innerHTML;
        body = body.replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n');
        body = body.replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n');
        body = body.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n');
        body = body.replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n');
        body = body.replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**');
        body = body.replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*');
        body = body.replace(/<br\s*\/?>/gi, '\n');
        body = body.replace(/<[^>]+>/g, '');
        body = body.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
        setF({ ...f, title, description: body.trim() });
      } else {
        // Plain text or markdown
        const title = file.name.replace(/\.(md|txt)$/i, '');
        setF({ ...f, title: f.title || title, description: text });
      }
      showExportNotice(lang === 'zh' ? `已导入: ${file.name}` : `Imported: ${file.name}`);
    } catch {
      alert(lang === 'zh' ? '文件读取失败' : 'Failed to read file');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4">
      <div className="absolute inset-0 bg-ink-950/60" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-xl shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden border border-[var(--border-color)]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-color)] shrink-0">
          <h3 className="text-lg font-semibold text-ink-900">
            {initial ? (lang === 'zh' ? '编辑协议' : 'Edit Protocol') : (lang === 'zh' ? '新协议' : 'New Protocol')}
          </h3>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {/* Open File */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.txt,.html,.htm"
              className="hidden"
              onChange={handleOpenFile}
            />
            <button onClick={() => fileInputRef.current?.click()} className="btn-secondary text-xs py-1.5 px-2.5">
              <FolderOpen className="w-3.5 h-3.5" /> {lang === 'zh' ? '打开' : 'Open'}
            </button>
            {/* Export */}
            <button onClick={handleExportHtml} className="btn-secondary text-xs py-1.5 px-2.5">
              <FileDown className="w-3.5 h-3.5" /> HTML
            </button>
            <button onClick={handleExportMarkdown} className="btn-secondary text-xs py-1.5 px-2.5">
              <FileText className="w-3.5 h-3.5" /> MD
            </button>
            <button onClick={handlePrint} className="btn-secondary text-xs py-1.5 px-2.5">
              <Printer className="w-3.5 h-3.5" /> {lang === 'zh' ? '打印' : 'Print'}
            </button>
            <button onClick={() => setShowPreview(!showPreview)} className="btn-ghost text-xs py-1.5 px-2.5">
              {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPreview ? (lang === 'zh' ? '隐藏预览' : 'Hide Preview') : (lang === 'zh' ? '显示预览' : 'Show Preview')}
            </button>
            <button onClick={onClose} className="text-ink-400 hover:text-ink-700 p-1"><X className="w-5 h-5" /></button>
          </div>
        </div>

        {/* Export Notice Toast */}
        {exportNotice && (
          <div className="shrink-0 bg-emerald-50 border-b border-emerald-200 px-5 py-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-sm text-emerald-700">{exportNotice}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Editor Panel */}
          <div className={`flex-1 flex flex-col min-w-0 border-r border-[var(--border-color)] ${showPreview ? 'md:w-1/2' : 'w-full'}`}>
            <div className="px-4 py-3 space-y-3 overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">{lang === 'zh' ? '标题' : 'Title'} *</label>
                  <input autoFocus className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
                </div>
                <div>
                  <label className="label">{lang === 'zh' ? '类别' : 'Category'}</label>
                  <input className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} placeholder={lang === 'zh' ? '例如：分子生物学' : 'e.g. Molecular Biology'} />
                </div>
              </div>

              {/* Expanded Markdown Toolbar */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="label">{lang === 'zh' ? '详细描述 (支持 Markdown)' : 'Description (Markdown supported)'}</label>
                  <div className="flex items-center gap-0.5 flex-wrap">
                    <ToolbarBtn icon={<Bold className="w-3.5 h-3.5" />} onClick={() => insertMd('**', '**')} title="Bold" />
                    <ToolbarBtn icon={<Italic className="w-3.5 h-3.5" />} onClick={() => insertMd('*', '*')} title="Italic" />
                    <ToolbarBtn icon={<Strikethrough className="w-3.5 h-3.5" />} onClick={() => insertMd('~~', '~~')} title="Strikethrough" />
                    <ToolbarBtn icon={<Underline className="w-3.5 h-3.5" />} onClick={() => insertMd('__', '__')} title="Underline" />
                    <ToolbarBtn icon={<Superscript className="w-3.5 h-3.5" />} onClick={() => insertMd('^{', '}')} title="Superscript" />
                    <ToolbarBtn icon={<Subscript className="w-3.5 h-3.5" />} onClick={() => insertMd('_{', '}')} title="Subscript" />
                    <div className="w-px h-4 bg-ink-200 mx-0.5" />
                    <ToolbarBtn icon={<Heading className="w-3.5 h-3.5" />} onClick={() => insertMd('## ', '')} title="Heading" />
                    <ToolbarBtn icon={<List className="w-3.5 h-3.5" />} onClick={() => insertMd('- ', '')} title="Bullet List" />
                    <ToolbarBtn icon={<ListOrdered className="w-3.5 h-3.5" />} onClick={() => insertMd('1. ', '')} title="Numbered List" />
                    <ToolbarBtn icon={<Quote className="w-3.5 h-3.5" />} onClick={() => insertMd('> ', '')} title="Blockquote" />
                    <ToolbarBtn icon={<Minus className="w-3.5 h-3.5" />} onClick={() => insertMd('\n---\n', '')} title="Horizontal Rule" />
                    <div className="w-px h-4 bg-ink-200 mx-0.5" />
                    <ToolbarBtn icon={<Link className="w-3.5 h-3.5" />} onClick={insertLink} title="Link" />
                    <ToolbarBtn icon={<Table className="w-3.5 h-3.5" />} onClick={openTableEditor} title="Table" />
                    <ToolbarBtn icon={<Code className="w-3.5 h-3.5" />} onClick={() => insertMd('```\n', '\n```')} title="Code Block" />
                  </div>
                </div>
                <textarea
                  id="protocol-md"
                  className="textarea w-full font-mono text-[13px] leading-relaxed"
                  style={{ minHeight: '280px', resize: 'vertical' }}
                  value={f.description}
                  onChange={(e) => setF({ ...f, description: e.target.value })}
                  placeholder={lang === 'zh'
                    ? '输入 Markdown 格式的实验方案...\n\n## 试剂\n- Buffer A: 10 mM\n- Enzyme X: 2 μL\n\n## 步骤\n1. 准备样品\n2. 加入试剂\n\n| 试剂 | 体积 | 浓度 |\n|------|------|------|\n| Buffer | 50 μL | 1x |\n| Enzyme | 2 μL | 10 U/μL |'
                    : 'Enter protocol in Markdown...\n\n## Reagents\n- Buffer A: 10 mM\n- Enzyme X: 2 μL\n\n## Steps\n1. Prepare sample\n2. Add reagents\n\n| Reagent | Volume | Concentration |\n|---------|--------|---------------|\n| Buffer | 50 μL | 1x |\n| Enzyme | 2 μL | 10 U/μL |'}
                />
              </div>

              {/* Visual Table Editor */}
              {showTableEditor && (
                <div className="border border-ink-200 rounded-lg p-3 bg-ink-50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-ink-600">{lang === 'zh' ? '表格编辑器' : 'Table Editor'}</span>
                    <div className="flex gap-1">
                      <button type="button" onClick={addTableRow} className="text-[10px] px-2 py-1 bg-white border rounded hover:bg-ink-100">+ {lang === 'zh' ? '行' : 'Row'}</button>
                      <button type="button" onClick={removeTableRow} className="text-[10px] px-2 py-1 bg-white border rounded hover:bg-ink-100">- {lang === 'zh' ? '行' : 'Row'}</button>
                      <button type="button" onClick={addTableCol} className="text-[10px] px-2 py-1 bg-white border rounded hover:bg-ink-100">+ {lang === 'zh' ? '列' : 'Col'}</button>
                      <button type="button" onClick={removeTableCol} className="text-[10px] px-2 py-1 bg-white border rounded hover:bg-ink-100">- {lang === 'zh' ? '列' : 'Col'}</button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <tbody>
                        {tableCells.map((row, r) => (
                          <tr key={r} className={r === 0 ? 'bg-spindle-50' : ''}>
                            {row.map((cell, c) => (
                              <td key={c} className="border border-ink-200 p-0">
                                <input
                                  className="w-full px-2 py-1 text-xs bg-transparent outline-none"
                                  value={cell}
                                  onChange={(e) => updateTableCell(r, c, e.target.value)}
                                  placeholder={r === 0 ? (lang === 'zh' ? '表头' : 'Header') : (lang === 'zh' ? '数据' : 'Data')}
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex justify-end gap-2 mt-2">
                    <button type="button" onClick={() => setShowTableEditor(false)} className="text-[10px] px-3 py-1.5 border rounded hover:bg-ink-100">{lang === 'zh' ? '取消' : 'Cancel'}</button>
                    <button type="button" onClick={insertTableFromEditor} className="text-[10px] px-3 py-1.5 bg-spindle-600 text-white rounded hover:bg-spindle-700">{lang === 'zh' ? '插入表格' : 'Insert Table'}</button>
                  </div>
                </div>
              )}

              {/* Steps checklist */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label">{lang === 'zh' ? '步骤清单' : 'Step Checklist'}</label>
                  <button type="button" onClick={addStep} className="text-xs text-spindle-700 hover:underline font-medium">+ {lang === 'zh' ? '添加步骤' : 'Add Step'}</button>
                </div>
                <div className="space-y-1.5">
                  {f.steps.map((x, i) => (
                    <div key={x.id} className="flex gap-2 items-center">
                      <span className="text-xs text-ink-400 w-6 shrink-0 text-right">{i + 1}.</span>
                      <input type="checkbox" checked={x.done} onChange={() => toggleStep(x.id)} className="w-4 h-4 accent-spindle-600 shrink-0" />
                      <input className="input text-sm" value={x.text} onChange={(e) => setStep(x.id, e.target.value)} placeholder={lang === 'zh' ? '步骤描述...' : 'Step description...'} />
                      <button type="button" onClick={() => setF({ ...f, steps: f.steps.filter((y) => y.id !== x.id) })} className="text-ink-300 hover:text-red-500 shrink-0"><X className="w-4 h-4" /></button>
                    </div>
                  ))}
                  {f.steps.length === 0 && (
                    <p className="text-xs text-ink-400 italic">{lang === 'zh' ? '暂无步骤，点击上方按钮添加' : 'No steps yet. Click above to add.'}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Footer actions */}
            <div className="px-4 py-3 border-t border-[var(--border-color)] flex justify-between items-center shrink-0 bg-[var(--bg-page)]">
              {initial && onDelete ? (
                <button type="button" onClick={() => onDelete(initial.id)} className="btn-danger text-xs py-2"><Trash2 className="w-4 h-4" /> {lang === 'zh' ? '删除' : 'Delete'}</button>
              ) : <span />}
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className="btn-ghost text-xs py-2">{lang === 'zh' ? '取消' : 'Cancel'}</button>
                <button
                  type="button"
                  onClick={() => { if (f.title.trim()) { const { id, createdAt, ...rest } = f; onSave(rest); } }}
                  className="btn-primary text-xs py-2"
                >
                  {initial ? (lang === 'zh' ? '保存' : 'Save') : (lang === 'zh' ? '添加' : 'Add')}
                </button>
              </div>
            </div>
          </div>

          {/* Preview Panel */}
          {showPreview && (
            <div className="hidden md:block md:w-1/2 bg-[var(--bg-page)] overflow-y-auto p-5">
              <div className="max-w-none prose-protocol">
                <h1 className="text-xl font-bold text-ink-900 mb-1">{f.title || (lang === 'zh' ? '（无标题）' : '(Untitled)')}</h1>
                {f.category && <p className="text-sm text-ink-500 mb-4">{lang === 'zh' ? '类别' : 'Category'}: {f.category}</p>}
                <div dangerouslySetInnerHTML={{ __html: renderMarkdown(f.description) }} />
                {f.steps.length > 0 && (
                  <>
                    <h2 className="text-lg font-bold text-ink-900 mt-6 mb-3">{lang === 'zh' ? '步骤清单' : 'Step Checklist'}</h2>
                    <ol className="space-y-1.5 list-decimal list-inside">
                      {f.steps.map((s) => (
                        <li key={s.id} className={`text-sm ${s.done ? 'line-through text-ink-400' : 'text-ink-700'}`}>{s.text}</li>
                      ))}
                    </ol>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ToolbarBtn({ icon, onClick, title }: { icon: React.ReactNode; onClick: () => void; title: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="p-1.5 rounded hover:bg-ink-100 text-ink-500 transition-colors"
      title={title}
    >
      {icon}
    </button>
  );
}
