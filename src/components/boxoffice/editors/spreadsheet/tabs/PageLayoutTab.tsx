// =====================================================================
// Page Layout tab — print area, margins, orientation, scaling
// =====================================================================

import type { TabProps } from '../types';

const MARGIN_PRESETS = [
  { label: 'Normal', top: 1, right: 1, bottom: 1, left: 1 },
  { label: 'Wide', top: 1, right: 2, bottom: 1, left: 2 },
  { label: 'Narrow', top: 0.5, right: 0.5, bottom: 0.5, left: 0.5 },
];

export function PageLayoutTab({
  activeCellRef,
  metadata,
  setMetadata,
  showNotice,
  lang,
}: TabProps) {
  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);
  const pageLayout = metadata.pageLayout || {};
  const btn = 'btn-secondary text-[10px] py-1 px-2';

  const updatePageLayout = (patch: Partial<typeof pageLayout>) => {
    setMetadata((prev) => ({ ...prev, pageLayout: { ...(prev.pageLayout || {}), ...patch } }));
  };

  return (
    <div className="spreadsheet-toolbar flex items-center gap-3 px-3 py-2 overflow-x-auto">
      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <button
          onClick={() => {
            updatePageLayout({ printArea: activeCellRef.current || 'A1:Z50' });
            showNotice(t('Print area set', '已设置打印区域'));
          }}
          className={btn}
        >
          {t('Set Print Area', '设置打印区域')}
        </button>
        <button
          onClick={() => {
            updatePageLayout({ printArea: undefined });
            showNotice(t('Print area cleared', '已清除打印区域'));
          }}
          className={btn}
        >
          {t('Clear Print Area', '清除打印区域')}
        </button>
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <span className="text-[10px] text-[var(--text-muted)]">{t('Margins', '页边距')}</span>
        {MARGIN_PRESETS.map((m) => (
          <button
            key={m.label}
            onClick={() => updatePageLayout({ margins: { top: m.top, right: m.right, bottom: m.bottom, left: m.left } })}
            className={btn}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <button
          onClick={() => updatePageLayout({ orientation: 'portrait' })}
          className={`${btn} ${pageLayout.orientation === 'portrait' ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary-soft)]' : ''}`}
        >
          {t('Portrait', '纵向')}
        </button>
        <button
          onClick={() => updatePageLayout({ orientation: 'landscape' })}
          className={`${btn} ${pageLayout.orientation === 'landscape' ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary-soft)]' : ''}`}
        >
          {t('Landscape', '横向')}
        </button>
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <span className="text-[10px] text-[var(--text-muted)]">{t('Fit to', '调整为')}</span>
        <input
          type="number"
          min={0}
          className="input text-[10px] py-1 px-2 w-16"
          placeholder={t('W', '宽')}
          value={pageLayout.fitToWidth ?? ''}
          onChange={(e) => updatePageLayout({ fitToWidth: parseInt(e.target.value, 10) || 0 })}
        />
        <span className="text-[10px] text-[var(--text-muted)]">×</span>
        <input
          type="number"
          min={0}
          className="input text-[10px] py-1 px-2 w-16"
          placeholder={t('H', '高')}
          value={pageLayout.fitToHeight ?? ''}
          onChange={(e) => updatePageLayout({ fitToHeight: parseInt(e.target.value, 10) || 0 })}
        />
        <span className="text-[10px] text-[var(--text-muted)]">{t('pages', '页')}</span>
      </div>

      <div className="spreadsheet-toolbar-group flex items-center gap-1">
        <span className="text-[10px] text-[var(--text-muted)]">{t('Scale %', '缩放 %')}</span>
        <input
          type="number"
          min={10}
          max={400}
          className="input text-[10px] py-1 px-2 w-16"
          value={pageLayout.scale ?? 100}
          onChange={(e) => updatePageLayout({ scale: parseInt(e.target.value, 10) || 100 })}
        />
      </div>
    </div>
  );
}
