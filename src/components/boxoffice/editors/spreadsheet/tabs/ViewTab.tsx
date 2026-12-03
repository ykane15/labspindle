// =====================================================================
// View tab — view modes, freeze panes, zoom, gridlines/headings
// =====================================================================

import type { TabProps } from '../types';

export function ViewTab({
  metadata,
  setMetadata,
  containerRef,
  showNotice,
  lang,
}: TabProps) {
  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);
  const view = metadata.view || {};
  const btn = 'btn-secondary text-[10px] py-1 px-2';

  const updateView = (patch: Partial<typeof view>) => {
    setMetadata((prev) => ({ ...prev, view: { ...(prev.view || {}), ...patch } }));
  };

  const applyZoom = (zoom: number) => {
    updateView({ zoom });
    if (containerRef.current) {
      containerRef.current.style.transform = `scale(${zoom / 100})`;
      containerRef.current.style.transformOrigin = 'top left';
    }
  };

  const toggleGridlines = () => {
    const next = view.showGridlines !== false;
    updateView({ showGridlines: next });
    if (containerRef.current) {
      containerRef.current.classList.toggle('spreadsheet-hide-gridlines', !next);
    }
  };

  const toggleHeadings = () => {
    const next = view.showHeadings !== false;
    updateView({ showHeadings: next });
    if (containerRef.current) {
      containerRef.current.classList.toggle('spreadsheet-hide-headings', !next);
    }
  };

  const freeze = (r: number, c: number) => {
    updateView({ freeze: { r, c } });
    showNotice(t('Panes frozen', '已冻结窗格'));
  };

  return (
    <div className="spreadsheet-toolbar flex items-center gap-3 px-3 py-2 overflow-x-auto">
      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        {(['normal', 'pageBreak', 'formula'] as const).map((mode) => (
          <button
            key={mode}
            onClick={() => updateView({ mode })}
            className={`${btn} ${view.mode === mode ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary-soft)]' : ''}`}
          >
            {mode === 'normal' && t('Normal', '普通')}
            {mode === 'pageBreak' && t('Page Break', '分页预览')}
            {mode === 'formula' && t('Formula', '公式视图')}
          </button>
        ))}
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <button onClick={() => freeze(1, 0)} className={btn}>{t('Freeze Top Row', '冻结首行')}</button>
        <button onClick={() => freeze(0, 1)} className={btn}>{t('Freeze First Col', '冻结首列')}</button>
        <button onClick={() => freeze(2, 2)} className={btn}>{t('Freeze Custom', '自定义冻结')}</button>
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <span className="text-[10px] text-[var(--text-muted)]">{t('Zoom', '缩放')}</span>
        <input
          type="range"
          min={50}
          max={200}
          value={view.zoom ?? 100}
          onChange={(e) => applyZoom(parseInt(e.target.value, 10))}
          className="w-24 accent-[var(--primary)]"
        />
        <span className="text-[10px] text-[var(--text-muted)] w-8">{view.zoom ?? 100}%</span>
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <button onClick={toggleGridlines} className={`${btn} ${view.showGridlines === false ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary-soft)]' : ''}`}>
          {t('Gridlines', '网格线')}
        </button>
        <button onClick={toggleHeadings} className={`${btn} ${view.showHeadings === false ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary-soft)]' : ''}`}>
          {t('Headings', '行列标题')}
        </button>
      </div>
    </div>
  );
}
