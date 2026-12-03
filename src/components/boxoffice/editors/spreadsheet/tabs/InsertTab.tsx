// =====================================================================
// Insert tab — charts, images, equations, validation, pivot
// =====================================================================

import { useRef, useState } from 'react';
import { BarChart3, Image as ImageIcon, FunctionSquare, ListChecks, Table2 } from 'lucide-react';
import type { TabProps } from '../types';
import { applyToActiveCell } from '../tab-utils';
import { cellRefToRowCol } from '../../spreadsheet-utils';

export function InsertTab({
  getWorkbookData,
  setupUniver,
  activeCellRef,
  setMetadata,
  setActiveSidebar,
  showNotice,
  lang,
}: TabProps) {
  const [showEquation, setShowEquation] = useState(false);
  const [equation, setEquation] = useState('');
  const [showValidation, setShowValidation] = useState(false);
  const [validationType, setValidationType] = useState('list');
  const [validationValue, setValidationValue] = useState('');
  const imageRef = useRef<HTMLInputElement>(null);

  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);
  const btn = 'btn-secondary text-[10px] py-1 px-2';

  const insertEquation = () => {
    if (!equation.trim()) return;
    const data = getWorkbookData();
    applyToActiveCell(data, activeCellRef.current, (cell) => {
      cell.v = equation;
    });
    setupUniver(data);
    setShowEquation(false);
    setEquation('');
    showNotice(t('Equation inserted', '已插入公式'));
  };

  const saveValidation = () => {
    const ref = activeCellRef.current || 'A1';
    setMetadata((prev) => ({
      ...prev,
      validation: {
        ...(prev.validation || {}),
        [ref]: { type: validationType, criteria: validationType, value: validationValue },
      },
    }));
    setShowValidation(false);
    showNotice(t('Validation saved', '已保存数据验证'));
  };

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const id = `img-${Date.now()}`;
      const { r, c } = cellRefToRowCol(activeCellRef.current || 'A1');
      setMetadata((prev) => ({
        ...prev,
        images: [
          ...(prev.images || []),
          { id, dataUrl, x: c * 88 + 10, y: r * 23 + 10, width: 200, height: 150 },
        ],
      }));
      showNotice(t('Image inserted', '已插入图片'));
    };
    reader.readAsDataURL(file);
    if (imageRef.current) imageRef.current.value = '';
  };

  return (
    <div className="spreadsheet-toolbar flex items-center gap-3 px-3 py-2 overflow-x-auto">
      <input
        ref={imageRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImage}
      />
      <button onClick={() => setActiveSidebar('chart')} className={btn}>
        <BarChart3 className="w-3 h-3" /> {t('Chart Wizard', '图表向导')}
      </button>
      <button onClick={() => imageRef.current?.click()} className={btn}>
        <ImageIcon className="w-3 h-3" /> {t('Image', '图片')}
      </button>
      <button onClick={() => setShowEquation(true)} className={btn}>
        <FunctionSquare className="w-3 h-3" /> {t('Equation', '公式')}
      </button>
      <button onClick={() => setShowValidation(true)} className={btn}>
        <ListChecks className="w-3 h-3" /> {t('Data Validation', '数据验证')}
      </button>
      <button onClick={() => setActiveSidebar('pivot')} className={btn}>
        <Table2 className="w-3 h-3" /> {t('Pivot Table', '数据透视表')}
      </button>

      {showEquation && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/40" onClick={() => setShowEquation(false)} />
          <div className="relative card p-4 w-80">
            <h4 className="text-sm font-semibold mb-2">{t('Insert Equation', '插入公式')}</h4>
            <input
              className="input text-xs mb-2"
              value={equation}
              onChange={(e) => setEquation(e.target.value)}
              placeholder="e.g. E = mc^2"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowEquation(false)} className="btn-ghost text-xs py-1">{t('Cancel', '取消')}</button>
              <button onClick={insertEquation} className="btn-primary text-xs py-1">{t('Insert', '插入')}</button>
            </div>
          </div>
        </div>
      )}

      {showValidation && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/40" onClick={() => setShowValidation(false)} />
          <div className="relative card p-4 w-80">
            <h4 className="text-sm font-semibold mb-2">{t('Data Validation', '数据验证')}</h4>
            <select
              className="select text-xs mb-2"
              value={validationType}
              onChange={(e) => setValidationType(e.target.value)}
            >
              <option value="list">{t('List', '列表')}</option>
              <option value="number">{t('Number', '数值')}</option>
              <option value="date">{t('Date', '日期')}</option>
              <option value="textLength">{t('Text length', '文本长度')}</option>
            </select>
            <input
              className="input text-xs mb-2"
              value={validationValue}
              onChange={(e) => setValidationValue(e.target.value)}
              placeholder={t('Criteria value', '条件值')}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowValidation(false)} className="btn-ghost text-xs py-1">{t('Cancel', '取消')}</button>
              <button onClick={saveValidation} className="btn-primary text-xs py-1">{t('Save', '保存')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
