import { useState } from 'react';
import { useStore } from '@/stores';
import type { LiteratureNote } from '@/types';
import { Plus, X, Trash2, Search, ExternalLink, BookOpen, Download, FileText, Database, Loader2 } from 'lucide-react';
import { fetchZoteroItems, zoteroItemToLiterature } from '@/plugins/zotero';
import { fetchLiteratureMeta } from '@/plugins/literature';
import { openPdfInBrowser, downloadPdf } from '@/plugins/pdf';

export function Literature() {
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
  const [zoteroLoading, setZoteroLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [pdfDownloading, setPdfDownloading] = useState<number | null>(null);

  const filtered = literature.filter((l) => {
    const q = search.toLowerCase();
    return (
      l.title.toLowerCase().includes(q) ||
      l.authors.toLowerCase().includes(q) ||
      l.doi?.toLowerCase().includes(q) ||
      l.journal.toLowerCase().includes(q) ||
      l.abstract.toLowerCase().includes(q)
    );
  });

  const lookupDOI = async () => {
    const cleanDoi = doiInput.trim();
    if (!cleanDoi) return;

    // Check for existing entry with same DOI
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
        projectId: null,
      };
      addLiterature(newLit);
      setDoiInput('');
    } catch (err: any) {
      alert(lang === 'zh' ? `未找到DOI: ${err?.message || ''}` : `DOI not found: ${err?.message || ''}`);
    } finally {
      setLoadingDoi(false);
    }
  };

  const importFromZotero = async () => {
    setZoteroLoading(true);
    try {
      const items = await fetchZoteroItems();
      if (items.length === 0) {
        alert(lang === 'zh' ? 'Zotero 未连接或未找到条目。请确保 Zotero 运行且本地服务器已启用。' : 'Zotero not connected or no items found. Make sure Zotero is running with local server enabled.');
        return;
      }
      let imported = 0;
      for (const item of items.slice(0, 20)) {
        const lit = zoteroItemToLiterature(item);
        if (lit.doi && literature.some((l) => l.doi === lit.doi)) continue;
        addLiterature(lit);
        imported++;
      }
      alert(lang === 'zh' ? `已导入 ${imported} 条文献` : `Imported ${imported} papers from Zotero`);
    } catch {
      alert(lang === 'zh' ? 'Zotero 连接失败。请检查设置中的端口。' : 'Failed to connect to Zotero. Check the port in Settings.');
    } finally {
      setZoteroLoading(false);
    }
  };

  const handlePdfClick = (doi: string, title: string) => {
    openPdfInBrowser(doi, title, lang);
  };

  const handleDownloadPdf = async (id: number, doi: string, title: string) => {
    setPdfDownloading(id);
    const ok = await downloadPdf(doi, title, lang);
    setPdfDownloading(null);
    if (!ok) {
      openPdfInBrowser(doi, title, lang);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-ink-900">
            {lang === 'zh' ? '文献' : 'Literature'}
          </h2>
          <p className="text-sm text-ink-500 mt-1">
            {lang === 'zh'
              ? 'CrossRef + Semantic Scholar + OpenAlex 自动获取元数据与摘要'
              : 'Auto-fetch metadata & abstract via CrossRef, Semantic Scholar & OpenAlex'}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={importFromZotero} disabled={zoteroLoading} className="btn-secondary shrink-0 text-sm">
            <Database className="w-4 h-4" />
            {zoteroLoading ? '...' : (lang === 'zh' ? 'Zotero' : 'Zotero')}
          </button>
          <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary shrink-0">
            <Plus className="w-4 h-4" />
            {lang === 'zh' ? '新文献' : 'New Paper'}
          </button>
        </div>
      </div>

      {/* DOI Lookup */}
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

      {/* Search */}
      <div className="mb-4">
        <input
          className="input max-w-md"
          placeholder={lang === 'zh' ? '搜索标题、作者、期刊、摘要...' : 'Search title, authors, journal, abstract...'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="card p-8 text-center">
          <BookOpen className="w-10 h-10 text-spindle-400 mx-auto mb-3" />
          <p className="text-ink-500">{lang === 'zh' ? '暂无文献记录' : 'No literature yet'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((l) => {
            const isExpanded = expandedId === l.id;
            const hasAbstract = l.abstract && l.abstract.trim().length > 0;
            const isDownloading = pdfDownloading === l.id;
            return (
              <div
                key={l.id}
                className="card p-4 hover:border-spindle-300 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h4
                      className="font-semibold text-ink-900 text-sm leading-snug cursor-pointer hover:text-spindle-700"
                      onClick={() => setExpandedId(isExpanded ? null : l.id)}
                    >
                      {l.title || (lang === 'zh' ? '（无标题）' : '(Untitled)')}
                    </h4>
                    <p className="text-xs text-ink-500 mt-1">{l.authors}</p>
                    <p className="text-xs text-ink-400 mt-0.5">
                      {l.journal}{l.year && ` · ${l.year}`}
                      {l.doi && <span className="ml-2 text-spindle-600">DOI: {l.doi}</span>}
                      {hasAbstract && (
                        <span className="ml-2 text-emerald-600 text-[10px] font-medium">
                          {lang === 'zh' ? '✓ 有摘要' : '✓ Abstract'}
                        </span>
                      )}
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
                    {l.doi && (
                      <button
                        onClick={() => handlePdfClick(l.doi!, l.title)}
                        className="p-1.5 rounded-md hover:bg-ink-100 text-ink-400 hover:text-spindle-600"
                        title={lang === 'zh' ? '在浏览器打开 PDF' : 'Open PDF in browser'}
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    )}
                    {l.doi && (
                      <button
                        onClick={() => handleDownloadPdf(l.id, l.doi!, l.title)}
                        disabled={isDownloading}
                        className="p-1.5 rounded-md hover:bg-ink-100 text-ink-400 hover:text-spindle-600 disabled:opacity-50"
                        title={lang === 'zh' ? '下载 PDF' : 'Download PDF'}
                      >
                        {isDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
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
    initial || { id: 0, doi: '', title: '', authors: '', journal: '', year: '', abstract: '', notes: '', tags: [], projectId: null, createdAt: '' }
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-ink-900">{initial ? (lang === 'zh' ? '编辑文献' : 'Edit Paper') : (lang === 'zh' ? '新文献' : 'New Paper')}</h3>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); const { id, createdAt, ...rest } = f; onSave(rest); }}>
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
          <textarea rows={3} className="textarea mb-4" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />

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
