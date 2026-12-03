// =====================================================================
// BoxOffice — Spreadsheet editor (Univer Sheets) with LabSpindle ribbon
// =====================================================================

import { useEffect, useRef, useState, useCallback } from 'react';
import { useStore } from '@/stores';
import type { Protocol } from '@/types';
import { saveFile } from '@/lib/tauri';
import * as XLSX from 'xlsx';
import { exportReproducibilityBundle } from '../lib/bundleExport';
export { spreadsheetToPlainText } from '../lib/aiContext';
import {
  createUniver,
  LocaleType,
  mergeLocales,
  type IWorkbookData,
} from '@univerjs/presets';
import { UniverSheetsCorePreset } from '@univerjs/preset-sheets-core';
import UniverPresetSheetsCoreEnUS from '@univerjs/preset-sheets-core/locales/en-US';
import UniverPresetSheetsCoreZhCN from '@univerjs/preset-sheets-core/locales/zh-CN';
import {
  X, Trash2, FileDown, FolderOpen, CheckCircle2, FileSpreadsheet, Package,
  Save,
} from 'lucide-react';
import '@univerjs/preset-sheets-core/lib/index.css';
import { workbookToAoa } from './spreadsheet-utils';
import { defaultFileName } from '@/lib/fileFormats';
import { importXlsxFile, importCsvFile } from '@/lib/importFiles';
import { SpreadsheetRibbon, type RibbonTab } from './spreadsheet/ribbon/SpreadsheetRibbon';
import { HomeTab } from './spreadsheet/tabs/HomeTab';
import { InsertTab } from './spreadsheet/tabs/InsertTab';
import { PageLayoutTab } from './spreadsheet/tabs/PageLayoutTab';
import { FormulasTab } from './spreadsheet/tabs/FormulasTab';
import { DataTab } from './spreadsheet/tabs/DataTab';
import { ReviewTab } from './spreadsheet/tabs/ReviewTab';
import { ViewTab } from './spreadsheet/tabs/ViewTab';
import { ChartWizard } from './spreadsheet/sidebars/ChartWizard';
import { StatisticalSidebar } from './spreadsheet/sidebars/StatisticalSidebar';
import { MetadataSidebar } from './spreadsheet/sidebars/MetadataSidebar';
import { PivotBuilder } from './spreadsheet/sidebars/PivotBuilder';
import { importPzfx } from './spreadsheet/import/pzfxImport';
import type { SidebarId, SpreadsheetMetadata } from './spreadsheet/types';
import { DetachedWindowButton } from '@/components/DetachedWindowButton';
import { returnAndReembed } from '@/lib/detachedWindow';
import { useLabDocEditor } from '@/lib/useLabDocEditor';
import { DirtyConfirmDialog } from '@/components/DirtyConfirmDialog';
import { SaveAsSplitButton } from '@/components/boxoffice/SaveAsMenu';

const DEFAULT_ROWS = 50;
const DEFAULT_COLS = 26;

const safeName = (base: string) =>
  base.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 50) || 'spreadsheet';

function emptyWorkbook(): IWorkbookData {
  return {
    id: 'workbook',
    name: 'Sheet1',
    appVersion: '3.0.0',
    locale: LocaleType.EN_US,
    styles: {},
    sheetOrder: ['sheet-1'],
    sheets: {
      'sheet-1': {
        id: 'sheet-1',
        name: 'Sheet1',
        rowCount: DEFAULT_ROWS,
        columnCount: DEFAULT_COLS,
        cellData: {},
        rowData: {},
        columnData: {},
        defaultColumnWidth: 88,
        defaultRowHeight: 23,
      },
    },
  } as IWorkbookData;
}

function exportCsv(workbook: IWorkbookData): string {
  const ws = XLSX.utils.aoa_to_sheet(workbookToAoa(workbook as any));
  return XLSX.utils.sheet_to_csv(ws);
}

function workbookToXlsxBlob(workbook: IWorkbookData): Blob {
  const sheet = Object.values(workbook.sheets)[0];
  const cellData = (sheet as any)?.cellData || {};

  let maxRow = 0;
  let maxCol = 0;
  Object.keys(cellData).forEach((r) => {
    const rowIdx = parseInt(r, 10);
    maxRow = Math.max(maxRow, rowIdx);
    Object.keys(cellData[rowIdx]).forEach((c) => {
      maxCol = Math.max(maxCol, parseInt(c, 10));
    });
  });

  const aoa: any[][] = [];
  for (let r = 0; r <= maxRow; r++) {
    const row: any[] = [];
    for (let c = 0; c <= maxCol; c++) {
      const cell = cellData[r]?.[c];
      if (cell?.f) {
        row.push({ f: cell.f, v: cell.v });
      } else {
        row.push(cell?.v ?? '');
      }
    }
    aoa.push(row);
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  XLSX.utils.book_append_sheet(wb, ws, (sheet as any)?.name || 'Sheet1');
  const data = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const u8 = new Uint8Array(data);
  return new Blob([u8], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export function SpreadsheetEditor({ initial, fileContent, onSave, onDelete, onClose, isActive = true, onDirtyChange, tabId, inline = false }: {
  initial: Protocol | null;
  fileContent?: string;
  onSave: (p: Partial<Protocol>) => void;
  onDelete?: (id: number) => void;
  onClose: () => void;
  isActive?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  tabId?: string;
  inline?: boolean;
}) {
  const settings = useStore((s) => s.settings);
  const projects = useStore((s) => s.projects);
  const meetings = useStore((s) => s.meetings);
  const protocols = useStore((s) => s.protocols);
  const literature = useStore((s) => s.literature);
  const lang = settings.language;

  const title = initial?.title || '';
  const untitled = lang === 'zh' ? '未命名表格' : 'Untitled Spreadsheet';
  const [notice, setNotice] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<RibbonTab>('home');
  const [activeSidebar, setActiveSidebar] = useState<SidebarId>(null);
  const [metadata, setMetadataState] = useState<SpreadsheetMetadata>({});
  const [workbookData, setWorkbookData] = useState<IWorkbookData>(emptyWorkbook());

  const containerRef = useRef<HTMLDivElement>(null);
  const univerAPIRef = useRef<any>(null);
  const workbookRef = useRef<any>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const activeCellRef = useRef<string>('A1');

  const produceFile = useCallback(async (variant?: string) => {
    const base = title || untitled;
    if (variant === 'csv') {
      return {
        blob: new Blob([exportCsv(getWorkbookData())], { type: 'text/csv' }),
        defaultName: defaultFileName(base, 'spreadsheet').replace(/\.xlsx$/i, '.csv'),
        filters: [{ name: 'CSV (first sheet)', extensions: ['csv'] }],
      };
    }
    return {
      blob: workbookToXlsxBlob(getWorkbookData()),
      defaultName: defaultFileName(base, 'spreadsheet'),
      filters: [{ name: 'Excel', extensions: ['xlsx'] }],
    };
  }, [title, untitled]);

  const {
    dirty, markDirty, saving, saveNotice,
    handleSave, handleSaveAs, showConfirm,
    confirmClose, onConfirmSave, onConfirmDiscard, onConfirmCancel,
  } = useLabDocEditor({
    initial,
    fileContent,
    docType: 'spreadsheet',
    produceFile,
    onSave,
    isActive,
    tabId,
  });

  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 5000);
  };

  const notifySaved = (saved: string | null, filename: string) => {
    if (!saved) return;
    if (saved === filename) {
      showNotice(lang === 'zh' ? `已下载: ${filename}（保存在下载文件夹中）` : `Downloaded: ${filename} (saved to your Downloads folder)`);
    } else {
      showNotice(lang === 'zh' ? `已保存: ${saved}` : `Saved: ${saved}`);
    }
  };

  const setMetadata = useCallback((value: SpreadsheetMetadata | ((prev: SpreadsheetMetadata) => SpreadsheetMetadata)) => {
    setMetadataState(value);
    markDirty();
  }, [markDirty]);

  function getWorkbookData(): IWorkbookData {
    if (!workbookRef.current) return emptyWorkbook();
    return workbookRef.current.save() as IWorkbookData;
  }

  const setupUniver = useCallback((data: IWorkbookData, userInitiated = false) => {
    if (!containerRef.current) return;
    if (univerAPIRef.current) {
      try {
        univerAPIRef.current.dispose();
      } catch (e) {
        console.error(e);
      }
      univerAPIRef.current = null;
      workbookRef.current = null;
    }

    const presetLocale = lang === 'zh' ? LocaleType.ZH_CN : LocaleType.EN_US;
    const localeData = lang === 'zh'
      ? mergeLocales(UniverPresetSheetsCoreZhCN)
      : mergeLocales(UniverPresetSheetsCoreEnUS);

    const { univerAPI } = createUniver({
      locale: presetLocale,
      locales: { [presetLocale]: localeData },
      presets: [
        UniverSheetsCorePreset({
          container: containerRef.current,
        }),
      ],
    });

    univerAPIRef.current = univerAPI;
    workbookRef.current = univerAPI.createWorkbook(data);
    setWorkbookData(data);
    setReady(true);

    // Listen to active cell changes when API surface is available
    try {
      const sheet = workbookRef.current.getActiveSheet?.();
      const setActive = (range: any) => {
        if (range?.startRow != null && range?.startColumn != null) {
          const col = String.fromCharCode(65 + range.startColumn);
          activeCellRef.current = `${col}${range.startRow + 1}`;
        }
      };
      sheet?.onSelectionChange?.((s: any) => setActive(s));
    } catch {
      // API may not expose this; fallback is acceptable
    }

    if (userInitiated) {
      markDirty();
    }
  }, [lang, markDirty]);

  useEffect(() => {
    let initialData: IWorkbookData = emptyWorkbook();
    let initialMetadata: SpreadsheetMetadata = {};
    const source = fileContent ?? initial?.description;
    if (source) {
      try {
        const parsed = JSON.parse(source);
        if (parsed && typeof parsed === 'object') {
          if (parsed.workbook && parsed.workbook.sheets) {
            initialData = parsed.workbook as IWorkbookData;
            initialMetadata = parsed.metadata || {};
          } else if (parsed.sheets) {
            initialData = parsed as IWorkbookData;
          }
        }
      } catch {
        // ignore corrupt data
      }
    }
    setMetadataState(initialMetadata);
    setupUniver(initialData, false);

    return () => {
      try {
        univerAPIRef.current?.dispose();
      } catch (e) {
        console.error(e);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const handleReturnToMain = () => {
    confirmClose(() => {
      if (initial?.id) returnAndReembed(initial.id);
    });
  };

  const handleClose = () => confirmClose(onClose);

  const handleExportCsv = async () => {
    const csv = exportCsv(getWorkbookData());
    const filename = `${safeName(title)}.csv`;
    const saved = await saveFile(
      filename,
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      [{ name: 'CSV', extensions: ['csv'] }],
    );
    notifySaved(saved, filename);
  };

  const handleExportXlsx = async () => {
    const blob = workbookToXlsxBlob(getWorkbookData());
    const filename = `${safeName(title)}.xlsx`;
    const saved = await saveFile(filename, blob, [{ name: 'Excel', extensions: ['xlsx'] }]);
    notifySaved(saved, filename);
  };

  const handleExportReproBundle = async () => {
    const doc: Protocol = initial ?? {
      id: 0,
      title: title.trim() || untitled,
      description: JSON.stringify({ workbook: getWorkbookData(), metadata }),
      docType: 'spreadsheet',
      projectId: null,
      category: '',
      steps: [],
      tags: [],
      createdAt: new Date().toISOString(),
    };
    const content = await exportReproducibilityBundle(doc, protocols, literature, lang);
    const filename = `${safeName(title)}_bundle.zip`;
    const saved = await saveFile(filename, content, [{ name: 'ZIP', extensions: ['zip'] }]);
    notifySaved(saved, filename);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === 'csv') {
        const json = await importCsvFile(file);
        const parsed = JSON.parse(json);
        setupUniver(parsed.workbook as IWorkbookData, true);
      } else if (ext === 'xlsx') {
        const json = await importXlsxFile(file);
        const parsed = JSON.parse(json);
        setupUniver(parsed.workbook as IWorkbookData, true);
      } else if (ext === 'pzfx') {
        const text = await file.text();
        setupUniver(importPzfx(text), true);
      } else {
        throw new Error('Unsupported file type');
      }
      showNotice(lang === 'zh' ? `已导入: ${file.name}` : `Imported: ${file.name}`);
    } catch (err: any) {
      console.error('Import failed:', err);
      showNotice(lang === 'zh' ? `导入失败: ${err.message || ''}` : `Import failed: ${err.message || ''}`);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const tabProps = {
    univerAPIRef,
    workbookRef,
    getWorkbookData,
    setupUniver: (data: IWorkbookData) => setupUniver(data, true),
    activeCellRef,
    metadata,
    setMetadata,
    setActiveSidebar,
    showNotice,
    lang,
    containerRef,
  };

  const renderTab = () => {
    switch (activeTab) {
      case 'home': return <HomeTab {...tabProps} />;
      case 'insert': return <InsertTab {...tabProps} />;
      case 'pageLayout': return <PageLayoutTab {...tabProps} />;
      case 'formulas': return <FormulasTab {...tabProps} />;
      case 'data': return <DataTab {...tabProps} />;
      case 'review': return <ReviewTab {...tabProps} />;
      case 'view': return <ViewTab {...tabProps} />;
      default: return <HomeTab {...tabProps} />;
    }
  };

  const renderSidebar = () => {
    switch (activeSidebar) {
      case 'chart':
        return <ChartWizard workbookData={workbookData} lang={lang} onClose={() => setActiveSidebar(null)} showNotice={showNotice} />;
      case 'stats':
        return <StatisticalSidebar workbookData={workbookData} lang={lang} onClose={() => setActiveSidebar(null)} />;
      case 'metadata':
        return (
          <MetadataSidebar
            metadata={metadata}
            setMetadata={setMetadata}
            projects={projects}
            meetings={meetings}
            activeCellRef={activeCellRef.current}
            lang={lang}
            onClose={() => setActiveSidebar(null)}
          />
        );
      case 'pivot':
        return (
          <PivotBuilder
            workbookData={workbookData}
            getWorkbookData={getWorkbookData}
            setupUniver={(data: IWorkbookData) => setupUniver(data, true)}
            lang={lang}
            onClose={() => setActiveSidebar(null)}
            showNotice={showNotice}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className={inline ? 'flex flex-col flex-1 h-full min-h-0' : 'fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4'}>
      {!inline && <div className="absolute inset-0 bg-ink-950/60" onClick={handleClose} />}
      <div className={inline ? 'relative bg-[var(--bg-card)] flex flex-col flex-1 h-full min-h-0' : 'relative bg-[var(--bg-card)] rounded-xl shadow-2xl w-full max-w-7xl h-[92vh] flex flex-col overflow-hidden border border-[var(--border-color)]'}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-color)] shrink-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-spindle-600" />
            <h3 className="text-lg font-semibold text-ink-900">
              {initial
                ? (lang === 'zh' ? '编辑表格' : 'Edit Spreadsheet')
                : (lang === 'zh' ? '新表格' : 'New Spreadsheet')}
              {dirty && <span className="ml-2 text-[var(--warning)]">●</span>}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.pzfx"
              className="hidden"
              onChange={handleImport}
            />
            <button
              onClick={() => fileRef.current?.click()}
              className="btn-secondary text-xs py-1.5 px-2.5"
            >
              <FolderOpen className="w-3.5 h-3.5" /> {lang === 'zh' ? '导入' : 'Import'}
            </button>
            <button
              onClick={handleExportCsv}
              className="btn-secondary text-xs py-1.5 px-2.5"
            >
              <FileDown className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              onClick={handleExportXlsx}
              className="btn-secondary text-xs py-1.5 px-2.5"
            >
              <FileDown className="w-3.5 h-3.5" /> XLSX
            </button>
            <button
              onClick={handleExportReproBundle}
              className="btn-secondary text-xs py-1.5 px-2.5"
            >
              <Package className="w-3.5 h-3.5" /> {lang === 'zh' ? ' reproducibility bundle' : 'Repro Bundle'}
            </button>
            <SaveAsSplitButton
              lang={lang}
              disabled={saving}
              onSaveAs={(variant) => handleSaveAs(variant)}
              options={[
                { id: 'xlsx', label: 'Excel', ext: 'xlsx' },
                { id: 'csv', label: lang === 'zh' ? 'CSV（仅第一个工作表）' : 'CSV (first sheet)', ext: 'csv' },
              ]}
              currentId="xlsx"
            />
            <button
              onClick={handleSave}
              disabled={saving || !dirty}
              className="btn-primary text-xs py-1.5 px-2.5"
            >
              <Save className="w-3.5 h-3.5" /> {lang === 'zh' ? '保存' : 'Save'}
            </button>
            <DetachedWindowButton docId={initial?.id} filePath={initial?.filePath} onPoppedOut={handleClose} onReturnToMain={handleReturnToMain} inline={inline} />
            <button onClick={handleClose} className="text-ink-400 hover:text-ink-700 p-1">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {(notice || saveNotice) && (
          <div className="shrink-0 bg-emerald-50 border-b border-emerald-200 px-5 py-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-sm text-emerald-700">{notice || saveNotice}</span>
          </div>
        )}

        {/* Ribbon */}
        <div className="shrink-0 pt-2">
          <SpreadsheetRibbon activeTab={activeTab} setActiveTab={setActiveTab} lang={lang} />
          {renderTab()}
        </div>

        {/* Main workspace */}
        <div className="flex-1 overflow-hidden px-5 pb-4 min-h-0 flex gap-3">
          <div className="flex-1 min-w-0 relative rounded-lg border border-[var(--border-color)] overflow-hidden bg-[var(--bg-input)]">
            <div
              ref={containerRef}
              className="spreadsheet-editor-canvas relative w-full h-full overflow-hidden"
            >
              {!ready && (
                <div className="absolute inset-0 flex items-center justify-center bg-[var(--bg-card)] z-10">
                  <span className="text-sm text-ink-500">
                    {lang === 'zh' ? '加载表格引擎…' : 'Loading spreadsheet engine…'}
                  </span>
                </div>
              )}
            </div>
            {metadata.images?.map((img) => (
              <img
                key={img.id}
                src={img.dataUrl}
                alt=""
                style={{
                  position: 'absolute',
                  left: img.x,
                  top: img.y,
                  width: img.width,
                  height: img.height,
                  pointerEvents: 'none',
                }}
                className="rounded shadow-md"
              />
            ))}
          </div>
          {activeSidebar && (
            <div className="w-80 shrink-0 rounded-lg border border-[var(--border-color)] overflow-hidden bg-[var(--bg-card)]">
              {renderSidebar()}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--border-color)] flex justify-between items-center shrink-0 bg-[var(--bg-page)]">
          {initial && onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(initial.id)}
              className="btn-danger text-xs py-2"
            >
              <Trash2 className="w-4 h-4" /> {lang === 'zh' ? '删除' : 'Delete'}
            </button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={handleClose} className="btn-ghost text-xs py-2">
              {lang === 'zh' ? '取消' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !dirty}
              className="btn-primary text-xs py-2"
            >
              <Save className="w-4 h-4" />
              {initial ? (lang === 'zh' ? '保存' : 'Save') : (lang === 'zh' ? '添加' : 'Add')}
            </button>
          </div>
        </div>
      </div>

      <DirtyConfirmDialog
        open={showConfirm}
        lang={lang}
        onSave={onConfirmSave}
        onDiscard={onConfirmDiscard}
        onCancel={onConfirmCancel}
      />
    </div>
  );
}
