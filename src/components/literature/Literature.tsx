import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/stores';
import type { LiteratureNote } from '@/types';
import { Plus, X, Trash2, Search, ExternalLink, BookOpen, FileText, Loader2, Star, Download, SlidersHorizontal, Brain, Paperclip, RefreshCw } from 'lucide-react';
import { fetchLiteratureMeta } from '@/plugins/literature';
import { openPdfInBrowser } from '@/plugins/pdf';
import { saveFile } from '@/lib/tauri';
import { attachPdfToEntry, downloadPdfToEntry, extractPdfText, findOpenAccessPdfs } from '@/lib/papers';
import { openExternal } from '@/lib/tauri';
import { Document, Paragraph, TextRun, Packer, HeadingLevel } from 'docx';
import { getActiveAIProvider } from '@/lib/ai/storage';

function formatAuthors(authors: string, max = 5): string {
  if (!authors) return '';
  const list = authors.split(',').map(a => a.trim()).filter(Boolean);
  if (list.length <= max) return list.join(', ');
  return list.slice(0, max).join(', ') + ' et al.';
}

export function Literature() {
  const navigate = useNavigate();
  const literature = useStore((s) => s.literature);
  const addLiterature = useStore((s) => s.addLiterature);
  const updateLiterature = useStore((s) => s.updateLiterature);
  const deleteLiterature = useStore((s) => s.deleteLiterature);
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<LiteratureNote | null>(null);
  const [search, setSearch] = useState('');
  const [doiInput, setDoiInput] = useState('');
  const [loadingDoi, setLoadingDoi] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Advanced search: filter mode, tag filter, sort order
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'marked' | 'abstract'>('all');
  const [tagFilter, setTagFilter] = useState('');
  const [sortMode, setSortMode] = useState<'newest' | 'marked' | 'year'>('newest');
  const [exportDlg, setExportDlg] = useState(false);
  const [exportScope, setExportScope] = useState<'marked' | 'filtered'>('marked');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const allTags = Array.from(new Set(literature.flatMap((l) => l.tags))).sort();
  const markedCount = literature.filter((l) => l.marked).length;

  const filtered = literature
    .filter((l) => {
      const q = search.toLowerCase();
      const matchesSearch =
        l.title.toLowerCase().includes(q) ||
        l.authors.toLowerCase().includes(q) ||
        l.doi?.toLowerCase().includes(q) ||
        l.journal.toLowerCase().includes(q) ||
        l.abstract.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filterMode === 'marked' && !l.marked) return false;
      if (filterMode === 'abstract' && !(l.abstract && l.abstract.trim())) return false;
      if (tagFilter && !l.tags.includes(tagFilter)) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortMode === 'marked') return Number(b.marked) - Number(a.marked);
      if (sortMode === 'year') return (b.year || '').localeCompare(a.year || '');
      return 0; // newest first (store order)
    });

  const toggleMarked = (l: LiteratureNote) => {
    updateLiterature(l.id, { marked: !l.marked });
  };

  // PDF attach / download / AI-read busy indicator (per entry)
  const [pdfBusyId, setPdfBusyId] = useState<number | null>(null);

  /** Re-fetch canonical metadata (authors, journal, year, abstract) by DOI. */
  const handleRefreshMeta = async (l: LiteratureNote) => {
    if (!l.doi) {
      showExportNotice(lang === 'zh' ? '该文献没有 DOI，无法自动补全' : 'No DOI on this entry — cannot auto-complete');
      return;
    }
    try {
      setPdfBusyId(l.id);
      const meta = await fetchLiteratureMeta(l.doi);
      updateLiterature(l.id, {
        title: meta.title || l.title,
        authors: meta.authors || l.authors,
        journal: meta.journal || l.journal,
        year: meta.year || l.year,
        abstract: meta.abstract || l.abstract,
      });
      showExportNotice(lang === 'zh' ? '元数据已更新' : 'Metadata refreshed');
    } catch (e: any) {
      showExportNotice((lang === 'zh' ? '更新失败: ' : 'Refresh failed: ') + (e?.message || String(e)));
    } finally {
      setPdfBusyId(null);
    }
  };

  /** Attach a local PDF: copied into the app data dir, path stored on the entry. */
  const handleAttachPdf = async (l: LiteratureNote) => {
    try {
      setPdfBusyId(l.id);
      const path = await attachPdfToEntry(l.id);
      if (path) {
        updateLiterature(l.id, { pdfPath: path });
        showExportNotice(lang === 'zh' ? '已附加 PDF 文件' : 'PDF attached');
      }
    } catch (e: any) {
      showExportNotice((lang === 'zh' ? '附加失败: ' : 'Attach failed: ') + (e?.message || String(e)));
    } finally {
      setPdfBusyId(null);
    }
  };

  /** Find an open-access PDF via OpenAlex (by DOI) and download it. */
  const handleFindPdf = async (l: LiteratureNote) => {
    if (!l.doi) return;
    try {
      setPdfBusyId(l.id);
      showExportNotice(lang === 'zh' ? '正在查找开放获取 PDF…' : 'Searching for an open-access PDF…');
      const urls = await findOpenAccessPdfs(l.doi);
      if (urls.length === 0) {
        showExportNotice(lang === 'zh'
          ? '未找到开放获取的 PDF，请手动下载后使用“附加 PDF”'
          : 'No open-access PDF found — download it manually and use "Attach PDF"');
        return;
      }
      showExportNotice(lang === 'zh' ? '正在下载 PDF…' : 'Downloading PDF…');
      const path = await downloadPdfToEntry(l.id, urls);
      updateLiterature(l.id, { pdfPath: path });
      showExportNotice(lang === 'zh' ? 'PDF 已下载并保存到文献库' : 'PDF downloaded into the library');
    } catch (e: any) {
      // Repositories with anti-bot walls (e.g. Anubis/Cloudflare) block
      // programmatic downloads — open the PDF in the user's browser so
      // they can save it and attach it manually.
      try {
        const urls = await findOpenAccessPdfs(l.doi!);
        if (urls.length > 0) await openExternal(urls[0]);
      } catch { /* ignore */ }
      showExportNotice(lang === 'zh'
        ? '该网站阻止自动下载，已在浏览器中打开 PDF — 请保存后使用“附加 PDF”'
        : 'The site blocks automatic download — opened the PDF in your browser; save it, then use "Attach PDF"');
    } finally {
      setPdfBusyId(null);
    }
  };

  /**
   * Ask AI about a paper: hand the paper's content to the chat as attached
   * context (full PDF text when available, otherwise the abstract with web
   * search enabled). No prompt is generated — the user asks their own
   * question.
   */
  const handleAskAI = async (l: LiteratureNote) => {
    const meta = lang === 'zh'
      ? `标题：${l.title}\n作者：${l.authors}\n期刊：${l.journal}${l.year ? ` (${l.year})` : ''}${l.doi ? `\nDOI：${l.doi}` : ''}`
      : `Title: ${l.title}\nAuthors: ${l.authors}\nJournal: ${l.journal}${l.year ? ` (${l.year})` : ''}${l.doi ? `\nDOI: ${l.doi}` : ''}`;

    let text = '';
    let usedPdf = false;
    if (l.pdfPath) {
      try {
        setPdfBusyId(l.id);
        const extracted = await extractPdfText(l.pdfPath);
        if (extracted && extracted.length > 200) {
          text = extracted;
          usedPdf = true;
        }
      } catch {
        // fall through to abstract
      } finally {
        setPdfBusyId(null);
      }
    }
    if (!text) text = l.abstract || '';

    navigate('/ai', { state: { paper: { title: l.title, meta, text, usedPdf } } });
  };

  const showExportNotice = (msg: string) => {
    setExportNotice(msg);
    setTimeout(() => setExportNotice(null), 6000);
  };

  /** Export papers (marked or currently filtered) with abstracts as Word/txt/BibTeX/RIS. */
  const exportPapers = async (format: 'docx' | 'txt' | 'bib' | 'ris') => {
    const papers = exportScope === 'marked' ? literature.filter((l) => l.marked) : filtered;
    if (papers.length === 0) {
      showExportNotice(lang === 'zh' ? '没有可导出的文献' : 'No papers to export');
      setExportDlg(false);
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const base = `labspindle-papers-${exportScope}-${stamp}`;

    if (format === 'bib' || format === 'ris') {
      // Reference-manager formats: importable by Zotero, Mendeley, EndNote, JabRef…
      let body: string;
      let filename: string;
      if (format === 'bib') {
        const esc = (s: string) => s.replace(/[{}]/g, '');
        const usedKeys = new Set<string>();
        body = papers.map((l, i) => {
          const last = ((l.authors.split(',')[0] || '').trim().split(/\s+/).pop() || 'anon')
            .toLowerCase().replace(/[^a-z0-9]/g, '') || 'anon';
          const year = (l.year || '').replace(/\D/g, '').slice(0, 4);
          const word = (l.title.split(/\s+/)[0] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          let key = `${last}${year}${word}` || `ref${i + 1}`;
          while (usedKeys.has(key)) key = `${key}${usedKeys.size + 1}`;
          usedKeys.add(key);
          const authors = l.authors.split(',').map((a) => {
            const parts = a.trim().split(/\s+/);
            if (parts.length < 2) return a.trim();
            return `${parts[parts.length - 1]}, ${parts.slice(0, -1).join(' ')}`;
          }).join(' and ');
          const fields: string[] = [`  title = {${esc(l.title)}}`];
          if (authors) fields.push(`  author = {${esc(authors)}}`);
          if (l.journal) fields.push(`  journal = {${esc(l.journal)}}`);
          if (year) fields.push(`  year = {${year}}`);
          if (l.doi) fields.push(`  doi = {${l.doi}}`);
          if (l.abstract) fields.push(`  abstract = {${esc(l.abstract)}}`);
          if (l.tags.length) fields.push(`  keywords = {${esc(l.tags.join(', '))}}`);
          if (l.notes) fields.push(`  note = {${esc(l.notes)}}`);
          return `@article{${key},\n${fields.join(',\n')}\n}`;
        }).join('\n\n') + '\n';
        filename = `${base}.bib`;
        const saved = await saveFile(filename, new Blob([body], { type: 'application/x-bibtex' }),
          [{ name: 'BibTeX', extensions: ['bib'] }]);
        if (saved) showExportNotice(saved === filename
          ? (lang === 'zh' ? `已下载: ${filename}` : `Downloaded: ${filename}`)
          : (lang === 'zh' ? `已保存: ${saved}` : `Saved: ${saved}`));
      } else {
        body = papers.map((l) => {
          const lines = ['TY  - JOUR', `TI  - ${l.title}`];
          l.authors.split(',').map((a) => a.trim()).filter(Boolean).forEach((a) => lines.push(`AU  - ${a}`));
          if (l.journal) lines.push(`JO  - ${l.journal}`);
          if (l.year) lines.push(`PY  - ${l.year}`);
          if (l.doi) lines.push(`DO  - ${l.doi}`);
          if (l.abstract) lines.push(`AB  - ${l.abstract}`);
          l.tags.forEach((t) => lines.push(`KW  - ${t}`));
          if (l.notes) lines.push(`N1  - ${l.notes}`);
          lines.push('ER  - ');
          return lines.join('\n');
        }).join('\n\n') + '\n';
        filename = `${base}.ris`;
        const saved = await saveFile(filename, new Blob([body], { type: 'application/x-research-info-systems' }),
          [{ name: 'RIS', extensions: ['ris'] }]);
        if (saved) showExportNotice(saved === filename
          ? (lang === 'zh' ? `已下载: ${filename}` : `Downloaded: ${filename}`)
          : (lang === 'zh' ? `已保存: ${saved}` : `Saved: ${saved}`));
      }
      return;
    }

    if (format === 'txt') {
      const body = papers.map((l, i) =>
        `${i + 1}. ${l.title}\n` +
        `   ${l.authors}\n` +
        `   ${l.journal}${l.year ? ` · ${l.year}` : ''}${l.doi ? ` · DOI: ${l.doi}` : ''}\n` +
        (l.abstract ? `   Abstract: ${l.abstract}\n` : '') +
        (l.notes ? `   Notes: ${l.notes}\n` : '')
      ).join('\n');
      const filename = `${base}.txt`;
      const saved = await saveFile(filename, new Blob([body], { type: 'text/plain' }),
        [{ name: 'Text', extensions: ['txt'] }]);
      if (saved) showExportNotice(saved === filename
        ? (lang === 'zh' ? `已下载: ${filename}` : `Downloaded: ${filename}`)
        : (lang === 'zh' ? `已保存: ${saved}` : `Saved: ${saved}`));
    } else {
      const children: any[] = [
        new Paragraph({
          text: lang === 'zh' ? '文献导出' : 'Literature Export',
          heading: HeadingLevel.TITLE,
          spacing: { after: 200 },
        }),
        new Paragraph({
          children: [new TextRun({ text: `${papers.length} ${lang === 'zh' ? '篇文献' : 'papers'} · ${stamp}`, italics: true, size: 20 })],
          spacing: { after: 300 },
        }),
      ];
      for (const [i, l] of papers.entries()) {
        children.push(new Paragraph({ text: `${i + 1}. ${l.title}`, heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 80 } }));
        children.push(new Paragraph({
          children: [new TextRun({ text: `${l.authors} — ${l.journal}${l.year ? ` · ${l.year}` : ''}${l.doi ? ` · DOI: ${l.doi}` : ''}`, size: 20, color: '666666' })],
          spacing: { after: 120 },
        }));
        if (l.abstract) {
          children.push(new Paragraph({
            children: [
              new TextRun({ text: 'Abstract: ', bold: true, size: 22 }),
              new TextRun({ text: l.abstract, size: 22 }),
            ],
            spacing: { after: 160 },
          }));
        }
        if (l.notes) {
          children.push(new Paragraph({
            children: [
              new TextRun({ text: 'Notes: ', bold: true, size: 22 }),
              new TextRun({ text: l.notes, size: 22, italics: true }),
            ],
            spacing: { after: 160 },
          }));
        }
      }
      const doc = new Document({ sections: [{ properties: {}, children }] });
      const blob = await Packer.toBlob(doc);
      const filename = `${base}.docx`;
      const saved = await saveFile(filename, blob, [{ name: 'Word', extensions: ['docx'] }]);
      if (saved) showExportNotice(saved === filename
        ? (lang === 'zh' ? `已下载: ${filename}` : `Downloaded: ${filename}`)
        : (lang === 'zh' ? `已保存: ${saved}` : `Saved: ${saved}`));
    }
    setExportDlg(false);
  };

  const lookupDOI = async () => {
    const cleanDoi = doiInput.trim();
    if (!cleanDoi) return;

    const existing = literature.find((l) => l.doi === cleanDoi);
    if (existing) {
      const shouldUpdate = window.confirm(
        lang === 'zh'
          ? `DOI 已存在: "${existing.title || existing.doi}"。是否更新元数据和摘要？`
          : `DOI already exists: "${existing.title || existing.doi}". Update metadata & abstract?`
      );
      if (!shouldUpdate) return;
      setLoadingDoi(true);
      try {
        const meta = await fetchLiteratureMeta(cleanDoi);
        updateLiterature(existing.id, {
          doi: meta.doi,
          title: meta.title,
          authors: meta.authors,
          journal: meta.journal,
          year: meta.year,
          abstract: meta.abstract,
        });
        setDoiInput('');
      } catch (err: any) {
        alert(lang === 'zh' ? `更新失败: ${err?.message || ''}` : `Update failed: ${err?.message || ''}`);
      } finally {
        setLoadingDoi(false);
      }
      return;
    }

    setLoadingDoi(true);
    try {
      const meta = await fetchLiteratureMeta(cleanDoi);
      const newLit: Omit<LiteratureNote, 'id' | 'createdAt'> = {
        doi: meta.doi,
        title: meta.title,
        authors: meta.authors,
        journal: meta.journal,
        year: meta.year,
        abstract: meta.abstract,
        notes: '',
        tags: [],
        marked: false,
        projectId: null,
        pdfPath: null,
      };
      addLiterature(newLit);
      setDoiInput('');
    } catch (err: any) {
      alert(lang === 'zh' ? `未找到DOI: ${err?.message || ''}` : `DOI not found: ${err?.message || ''}`);
    } finally {
      setLoadingDoi(false);
    }
  };

  const handlePdfClick = (doi: string, title: string) => {
    openPdfInBrowser(doi, title, lang);
  };


  return (
    <div className="fade-in">
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h2 className="section-title">{lang === 'zh' ? '文献' : 'Literature'}</h2>
          <p className="section-subtitle">
            {lang === 'zh'
              ? 'CrossRef + Semantic Scholar + OpenAlex 自动获取元数据与摘要'
              : 'Auto-fetch metadata & abstract via CrossRef, Semantic Scholar & OpenAlex'}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setExportScope(markedCount > 0 ? 'marked' : 'filtered'); setExportDlg(true); }}
            disabled={literature.length === 0}
            className="btn-secondary shrink-0 text-sm"
            title={lang === 'zh' ? '导出文献（含摘要）为 Word 或 TXT' : 'Export papers with abstracts as Word or TXT'}
          >
            <Download className="w-4 h-4" />
            {lang === 'zh' ? '导出' : 'Export'}
          </button>
          <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary shrink-0">
            <Plus className="w-4 h-4" />
            {lang === 'zh' ? '新文献' : 'New Paper'}
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className="mb-4 rounded-[var(--radius-md)] px-4 py-2.5 text-sm border" style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)', borderColor: 'var(--primary)' }}>
          {exportNotice}
        </div>
      )}

      <div className="card p-4 mb-6">
        <div className="flex gap-2">
          <input
            className="input flex-1"
            placeholder={lang === 'zh' ? '输入DOI自动获取（例如：10.1038/s41586-021-03819-2）' : 'Enter DOI to auto-fetch (e.g. 10.1038/...)'}
            value={doiInput}
            onChange={(e) => setDoiInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && lookupDOI()}
          />
          <button onClick={lookupDOI} disabled={loadingDoi} className="btn-primary shrink-0">
            {loadingDoi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {loadingDoi ? (lang === 'zh' ? '获取中...' : 'Fetching...') : (lang === 'zh' ? '查找' : 'Lookup')}
          </button>
        </div>
        <p className="text-[11px] text-ink-400 mt-2">
          {lang === 'zh'
            ? 'CrossRef 获取元数据，Semantic Scholar / OpenAlex 补全摘要'
            : 'CrossRef for metadata, Semantic Scholar & OpenAlex for abstract'}
        </p>
      </div>

      <div className="mb-4">
        <div className="flex items-center gap-2 max-w-md">
          <input
            className="input flex-1"
            placeholder={lang === 'zh' ? '搜索标题、作者、期刊、摘要...' : 'Search title, authors, journal, abstract...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`p-2.5 rounded-lg border transition-colors shrink-0 ${showAdvanced ? 'border-spindle-400 text-spindle-600 bg-spindle-50' : 'border-[var(--border-color)] text-ink-400 hover:text-ink-600'}`}
            title={lang === 'zh' ? '高级搜索' : 'Advanced search'}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>

        {showAdvanced && (
          <div className="mt-3 card p-3 max-w-2xl flex items-center gap-3 flex-wrap">
            <div className="flex gap-1">
              {(['all', 'marked', 'abstract'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setFilterMode(m)}
                  className={`text-xs px-2.5 py-1.5 rounded-full border transition-colors ${
                    filterMode === m
                      ? 'bg-spindle-600 text-white border-spindle-600'
                      : 'border-[var(--border-color)] text-ink-500 hover:border-spindle-300'
                  }`}
                >
                  {m === 'all' && (lang === 'zh' ? '全部' : 'All')}
                  {m === 'marked' && <span className="inline-flex items-center gap-1"><Star className="w-3 h-3" />{lang === 'zh' ? '已标记' : 'Marked'} ({markedCount})</span>}
                  {m === 'abstract' && (lang === 'zh' ? '有摘要' : 'Has abstract')}
                </button>
              ))}
            </div>

            {allTags.length > 0 && (
              <select className="select max-w-[160px] text-xs py-1.5" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
                <option value="">{lang === 'zh' ? '所有标签' : 'All tags'}</option>
                {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            )}

            <select className="select max-w-[160px] text-xs py-1.5" value={sortMode} onChange={(e) => setSortMode(e.target.value as any)}>
              <option value="newest">{lang === 'zh' ? '最新优先' : 'Newest first'}</option>
              <option value="marked">{lang === 'zh' ? '标记优先' : 'Marked first'}</option>
              <option value="year">{lang === 'zh' ? '按年份' : 'By year'}</option>
            </select>

            <span className="text-xs text-ink-400 ml-auto">
              {filtered.length} / {literature.length} {lang === 'zh' ? '篇' : 'papers'}
            </span>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state max-w-xl mx-auto">
          <div className="empty-state-icon">
            <BookOpen className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-semibold text-ink-900 mb-2">
            {literature.length === 0
              ? (lang === 'zh' ? '还没有文献' : 'No literature yet')
              : (lang === 'zh' ? '没有匹配的文献' : 'No matching papers')}
          </h3>
          <p className="text-sm text-ink-500 mb-5">
            {literature.length === 0
              ? (lang === 'zh'
                  ? '输入 DOI 自动获取元数据，或手动添加第一篇文献。'
                  : 'Enter a DOI to auto-fetch metadata, or manually add your first paper.')
              : (lang === 'zh'
                  ? '尝试清除搜索条件，或调整高级筛选。'
                  : 'Try clearing your search or adjusting the advanced filters.')}
          </p>
          {literature.length === 0 && (
            <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary">
              <Plus className="w-4 h-4" />
              {lang === 'zh' ? '添加第一篇文献' : 'Add first paper'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((l) => {
            const isExpanded = expandedId === l.id;
            const hasAbstract = l.abstract && l.abstract.trim().length > 0;
            return (
              <div
                key={l.id}
                className="card card-hover p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h4
                      className="font-semibold text-ink-900 text-sm leading-snug cursor-pointer hover:text-spindle-700"
                      onClick={() => setExpandedId(isExpanded ? null : l.id)}
                    >
                      {l.title || (lang === 'zh' ? '（无标题）' : '(Untitled)')}
                    </h4>
                    <p className="text-xs text-ink-500 mt-1">{formatAuthors(l.authors)}</p>
                    <p className="text-xs text-ink-400 mt-0.5">
                      {l.journal}{l.year && ` · ${l.year}`}
                      {l.doi && <span className="ml-2 text-spindle-600">DOI: {l.doi}</span>}
                      {hasAbstract && (
                        <span className="ml-2 text-emerald-600 text-[10px] font-medium">
                          {lang === 'zh' ? '✓ 有摘要' : '✓ Abstract'}
                        </span>
                      )}
                      {l.pdfPath && (
                        <button
                          onClick={() => openExternal(l.pdfPath!)}
                          className="ml-2 text-emerald-600 text-[10px] font-medium hover:underline"
                          title={lang === 'zh' ? '打开已保存的 PDF' : 'Open the stored PDF'}
                        >
                          {lang === 'zh' ? '✓ PDF（打开）' : '✓ PDF (open)'}
                        </button>
                      )}
                      {l.tags.map((t) => (
                        <span key={t} className="ml-1.5 badge bg-spindle-50 text-spindle-700 text-[10px]">{t}</span>
                      ))}
                    </p>
                    {isExpanded && hasAbstract && (
                      <div className="mt-3 p-3 bg-ink-50 rounded-lg">
                        <p className="text-xs font-semibold text-ink-600 mb-1">{lang === 'zh' ? '摘要' : 'Abstract'}</p>
                        <p className="text-xs text-ink-600 leading-relaxed">{l.abstract}</p>
                      </div>
                    )}
                    {isExpanded && !hasAbstract && (
                      <div className="mt-3 p-3 bg-amber-50 rounded-lg">
                        <p className="text-xs text-amber-700">{lang === 'zh' ? '暂无摘要' : 'No abstract available'}</p>
                      </div>
                    )}
                    {isExpanded && l.notes && (
                      <div className="mt-2 p-3 bg-spindle-50 rounded-lg">
                        <p className="text-xs font-semibold text-spindle-700 mb-1">{lang === 'zh' ? '笔记' : 'Notes'}</p>
                        <p className="text-xs text-ink-600 leading-relaxed">{l.notes}</p>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => toggleMarked(l)}
                      className={`p-1.5 rounded-md transition-colors ${l.marked ? 'text-amber-500 hover:bg-amber-50' : 'hover:bg-ink-100 text-ink-300 hover:text-amber-500'}`}
                      title={l.marked ? (lang === 'zh' ? '取消标记' : 'Unmark') : (lang === 'zh' ? '标记此文献' : 'Mark this paper')}
                    >
                      <Star className="w-4 h-4" fill={l.marked ? 'currentColor' : 'none'} />
                    </button>
                    {getActiveAIProvider() && (
                      <button
                        onClick={() => handleAskAI(l)}
                        disabled={pdfBusyId === l.id}
                        className="p-1.5 rounded-md hover:bg-ink-100 text-ink-400 hover:text-spindle-600 disabled:opacity-50"
                        title={l.pdfPath
                          ? (lang === 'zh' ? '就这篇论文向 AI 提问（已附全文）' : 'Ask AI about this paper (full text attached)')
                          : (lang === 'zh' ? '就这篇论文向 AI 提问（联网搜索）' : 'Ask AI about this paper (web search)')}
                      >
                        {pdfBusyId === l.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
                      </button>
                    )}
                    <button
                      onClick={() => handleAttachPdf(l)}
                      disabled={pdfBusyId === l.id}
                      className="p-1.5 rounded-md hover:bg-ink-100 text-ink-400 hover:text-spindle-600 disabled:opacity-50"
                      title={l.pdfPath
                        ? (lang === 'zh' ? '更换附加的 PDF' : 'Replace attached PDF')
                        : (lang === 'zh' ? '附加 PDF 文件' : 'Attach PDF file')}
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>
                    {l.doi && !l.pdfPath && (
                      <button
                        onClick={() => handleFindPdf(l)}
                        disabled={pdfBusyId === l.id}
                        className="p-1.5 rounded-md hover:bg-ink-100 text-ink-400 hover:text-spindle-600 disabled:opacity-50"
                        title={lang === 'zh' ? '在线查找并下载 PDF' : 'Find & download PDF online'}
                      >
                        {pdfBusyId === l.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                      </button>
                    )}
                    {l.doi && (
                      <button
                        onClick={() => handlePdfClick(l.doi!, l.title)}
                        className="p-1.5 rounded-md hover:bg-ink-100 text-ink-400 hover:text-spindle-600"
                        title={lang === 'zh' ? '在浏览器打开' : 'Open in browser'}
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    )}
                    {l.doi && (
                      <button
                        onClick={() => handleRefreshMeta(l)}
                        disabled={pdfBusyId === l.id}
                        className="p-1.5 rounded-md hover:bg-ink-100 text-ink-400 hover:text-spindle-600 disabled:opacity-50"
                        title={lang === 'zh' ? '按 DOI 重新获取作者/摘要等元数据' : 'Refresh authors/abstract metadata via DOI'}
                      >
                        {pdfBusyId === l.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                      </button>
                    )}
                    <button
                      onClick={() => { setEditing(l); setShowForm(true); }}
                      className="p-1.5 rounded-md hover:bg-ink-100 text-ink-400 hover:text-spindle-600"
                      title={lang === 'zh' ? '编辑' : 'Edit'}
                    >
                      <FileText className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {exportDlg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setExportDlg(false)} />
          <div className="relative bg-[var(--bg-card)] rounded-xl shadow-xl w-full max-w-sm p-5 border border-[var(--border-color)]">
            <h4 className="font-semibold text-ink-900 mb-4">{lang === 'zh' ? '导出文献（含摘要）' : 'Export papers (with abstracts)'}</h4>

            <label className="label">{lang === 'zh' ? '导出范围' : 'Scope'}</label>
            <div className="flex gap-2 mb-4">
              <button
                onClick={() => setExportScope('marked')}
                className={`flex-1 text-xs px-3 py-2 rounded-lg border transition-colors ${exportScope === 'marked' ? 'bg-spindle-600 text-white border-spindle-600' : 'border-[var(--border-color)] text-ink-500'}`}
              >
                <Star className="w-3.5 h-3.5 inline mr-1" />
                {lang === 'zh' ? `已标记 (${markedCount})` : `Marked (${markedCount})`}
              </button>
              <button
                onClick={() => setExportScope('filtered')}
                className={`flex-1 text-xs px-3 py-2 rounded-lg border transition-colors ${exportScope === 'filtered' ? 'bg-spindle-600 text-white border-spindle-600' : 'border-[var(--border-color)] text-ink-500'}`}
              >
                {lang === 'zh' ? `当前筛选 (${filtered.length})` : `Filtered (${filtered.length})`}
              </button>
            </div>

            <label className="label">{lang === 'zh' ? '格式' : 'Format'}</label>
            <div className="flex gap-2 mb-2">
              <button onClick={() => exportPapers('docx')} className="flex-1 btn-primary justify-center text-xs">
                <FileText className="w-3.5 h-3.5" /> Word (.docx)
              </button>
              <button onClick={() => exportPapers('txt')} className="flex-1 btn-secondary justify-center text-xs">
                <Download className="w-3.5 h-3.5" /> Text (.txt)
              </button>
            </div>
            <div className="flex gap-2">
              <button onClick={() => exportPapers('bib')} className="flex-1 btn-secondary justify-center text-xs">
                <BookOpen className="w-3.5 h-3.5" /> BibTeX (.bib)
              </button>
              <button onClick={() => exportPapers('ris')} className="flex-1 btn-secondary justify-center text-xs">
                <BookOpen className="w-3.5 h-3.5" /> RIS (.ris)
              </button>
            </div>
            <p className="text-[10px] text-ink-400 mt-2">
              {lang === 'zh'
                ? '.bib / .ris 可直接导入 Zotero、Mendeley、EndNote 等文献管理工具'
                : '.bib / .ris import directly into Zotero, Mendeley, EndNote and similar tools'}
            </p>
            <div className="flex justify-end mt-4">
              <button onClick={() => setExportDlg(false)} className="btn-ghost text-xs">{lang === 'zh' ? '取消' : 'Cancel'}</button>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <LitForm
          initial={editing}
          onSave={(l) => {
            if (editing) updateLiterature(editing.id, l);
            else addLiterature(l as any);
            setShowForm(false);
            setEditing(null);
          }}
          onDelete={editing ? (id) => { deleteLiterature(id); setShowForm(false); setEditing(null); } : undefined}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      )}
    </div>
  );
}

function LitForm({ initial, onSave, onDelete, onClose }: {
  initial: LiteratureNote | null;
  onSave: (l: Partial<LiteratureNote>) => void;
  onDelete?: (id: number) => void;
  onClose: () => void;
}) {
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [f, setF] = useState<LiteratureNote>(
    initial || { id: 0, doi: '', title: '', authors: '', journal: '', year: '', abstract: '', notes: '', tags: [], marked: false, projectId: null, pdfPath: null, createdAt: '' }
  );
  const [tagsStr, setTagsStr] = useState((initial?.tags || []).join(', '));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] rounded-[var(--radius-lg)] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-ink-900">{initial ? (lang === 'zh' ? '编辑文献' : 'Edit Paper') : (lang === 'zh' ? '新文献' : 'New Paper')}</h3>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={(e) => {
          e.preventDefault();
          const { id, createdAt, ...rest } = f;
          const tags = tagsStr.split(',').map((t) => t.trim()).filter(Boolean);
          onSave({ ...rest, tags });
        }}>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="label">DOI</label>
              <input className="input" value={f.doi} onChange={(e) => setF({ ...f, doi: e.target.value })} />
            </div>
            <div>
              <label className="label">{lang === 'zh' ? '年份' : 'Year'}</label>
              <input className="input" value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })} />
            </div>
          </div>

          <label className="label">{lang === 'zh' ? '标题' : 'Title'}</label>
          <input className="input mb-3" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />

          <label className="label">{lang === 'zh' ? '作者' : 'Authors'}</label>
          <input className="input mb-3" value={f.authors} onChange={(e) => setF({ ...f, authors: e.target.value })} />

          <label className="label">{lang === 'zh' ? '期刊' : 'Journal'}</label>
          <input className="input mb-3" value={f.journal} onChange={(e) => setF({ ...f, journal: e.target.value })} />

          <label className="label">{lang === 'zh' ? '摘要' : 'Abstract'}</label>
          <textarea rows={4} className="textarea mb-3 text-xs leading-relaxed" value={f.abstract} onChange={(e) => setF({ ...f, abstract: e.target.value })} />

          <label className="label">{lang === 'zh' ? '笔记' : 'Notes'}</label>
          <textarea rows={3} className="textarea mb-3" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />

          <label className="label">{lang === 'zh' ? '标签（用逗号分隔）' : 'Tags (comma-separated)'}</label>
          <input className="input mb-3" value={tagsStr} onChange={(e) => setTagsStr(e.target.value)}
            placeholder={lang === 'zh' ? '例如：CRISPR, 综述, 待读' : 'e.g. CRISPR, review, to-read'} />

          <label className="flex items-center gap-2 mb-4 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={f.marked}
              onChange={(e) => setF({ ...f, marked: e.target.checked })}
              className="w-4 h-4 accent-amber-500"
            />
            <Star className={`w-4 h-4 ${f.marked ? 'text-amber-500' : 'text-ink-300'}`} fill={f.marked ? 'currentColor' : 'none'} />
            <span className="text-sm text-ink-700">{lang === 'zh' ? '标记此文献（用于筛选与导出）' : 'Mark this paper (for filtering & export)'}</span>
          </label>

          <div className="flex justify-between">
            {initial && onDelete ? (
              <button type="button" onClick={() => onDelete(initial.id)} className="btn-danger"><Trash2 className="w-4 h-4" /></button>
            ) : <span />}
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="btn-ghost">{lang === 'zh' ? '取消' : 'Cancel'}</button>
              <button type="submit" className="btn-primary">{initial ? (lang === 'zh' ? '保存' : 'Save') : (lang === 'zh' ? '添加' : 'Add')}</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
