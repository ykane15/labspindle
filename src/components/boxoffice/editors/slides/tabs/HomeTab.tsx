// =====================================================================
// BoxOffice Slides — Home tab
// =====================================================================

import {
  Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight,
  List, ListOrdered, Plus, Copy, Trash2, EyeOff, Type, Square,
  Circle, Minus, ArrowRight, ArrowUp, ArrowDown, Group, Ungroup,
  AlignVerticalJustifyCenter, AlignHorizontalJustifyCenter,
  MoveHorizontal, MoveVertical, RotateCw, FlipHorizontal,
} from 'lucide-react';
import type { SlideElement, SlideElementStyle, SlideLayout } from '../types';
import { SLIDE_LAYOUTS } from '../types';

interface Props {
  lang: 'en' | 'zh';
  selectedEl?: SlideElement;
  onAddSlide: () => void;
  onDuplicateSlide: () => void;
  onDeleteSlide: () => void;
  onHideSlide: () => void;
  onApplyLayout: (layout: SlideLayout) => void;
  onAddElement: (type: SlideElement['type']) => void;
  onUpdateStyle: (patch: Partial<SlideElementStyle>) => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onDeleteSelected: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onAlign: (mode: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  onDistribute: (axis: 'h' | 'v') => void;
  onRotate: (deg: number) => void;
  onFlip: (axis: 'h' | 'v') => void;
}

function ToolBtn({ onClick, active, title, children }: {
  onClick?: () => void;
  active?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded transition-colors ${
        active ? 'bg-spindle-100 text-spindle-700' : 'hover:bg-ink-100 text-ink-500'
      }`}
    >
      {children}
    </button>
  );
}

export function HomeTab(props: Props) {
  const {
    lang, selectedEl, onAddSlide, onDuplicateSlide, onDeleteSlide, onHideSlide,
    onApplyLayout, onAddElement, onUpdateStyle, onBringForward, onSendBackward,
    onDeleteSelected, onGroup, onUngroup, onAlign, onDistribute, onRotate, onFlip,
  } = props;

  const t = {
    slides: lang === 'zh' ? '幻灯片' : 'Slides',
    new: lang === 'zh' ? '新建' : 'New',
    duplicate: lang === 'zh' ? '复制' : 'Duplicate',
    delete: lang === 'zh' ? '删除' : 'Delete',
    hide: lang === 'zh' ? '隐藏' : 'Hide',
    layout: lang === 'zh' ? '版式' : 'Layout',
    font: lang === 'zh' ? '字体' : 'Font',
    paragraph: lang === 'zh' ? '段落' : 'Paragraph',
    drawing: lang === 'zh' ? '绘图' : 'Drawing',
    arrange: lang === 'zh' ? '排列' : 'Arrange',
    group: lang === 'zh' ? '组合' : 'Group',
    ungroup: lang === 'zh' ? '取消组合' : 'Ungroup',
    distributeH: lang === 'zh' ? '水平分布' : 'Distribute H',
    distributeV: lang === 'zh' ? '垂直分布' : 'Distribute V',
    rotate: lang === 'zh' ? '旋转' : 'Rotate',
    flipH: lang === 'zh' ? '水平翻转' : 'Flip H',
    flipV: lang === 'zh' ? '垂直翻转' : 'Flip V',
  };

  const isText = selectedEl?.type === 'text';

  return (
    <div className="flex items-start gap-3 px-3 py-2 bg-[var(--bg-page)] overflow-x-auto">
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.slides}</span>
        <div className="flex gap-1">
          <ToolBtn title={t.new} onClick={onAddSlide}><Plus className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title={t.duplicate} onClick={onDuplicateSlide}><Copy className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title={t.delete} onClick={onDeleteSlide}><Trash2 className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title={t.hide} onClick={onHideSlide}><EyeOff className="w-3.5 h-3.5" /></ToolBtn>
        </div>
      </div>
      <div className="w-px h-10 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.layout}</span>
        <select
          className="select text-xs py-1 px-2"
          onChange={(e) => onApplyLayout(e.target.value as SlideLayout)}
        >
          <option value="">{lang === 'zh' ? '选择版式' : 'Choose layout'}</option>
          {SLIDE_LAYOUTS.map((l) => (
            <option key={l.id} value={l.id}>{lang === 'zh' ? l.labelZh : l.label}</option>
          ))}
        </select>
      </div>
      <div className="w-px h-10 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.font}</span>
        <div className="flex gap-1">
          <ToolBtn active={selectedEl?.style?.bold} title="Bold" onClick={() => isText && onUpdateStyle({ bold: !selectedEl.style?.bold })}><Bold className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn active={selectedEl?.style?.italic} title="Italic" onClick={() => isText && onUpdateStyle({ italic: !selectedEl.style?.italic })}><Italic className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn active={selectedEl?.style?.underline} title="Underline" onClick={() => isText && onUpdateStyle({ underline: !selectedEl.style?.underline })}><Underline className="w-3.5 h-3.5" /></ToolBtn>
          <input
            type="number"
            value={selectedEl?.style?.fontSize || 18}
            onChange={(e) => onUpdateStyle({ fontSize: parseInt(e.target.value, 10) || 18 })}
            className="w-12 input text-xs py-1 px-1.5"
            title="Font size"
          />
          <input
            type="color"
            value={selectedEl?.style?.color || '#0f172a'}
            onChange={(e) => onUpdateStyle({ color: e.target.value })}
            className="w-7 h-7 p-0 border-0 rounded overflow-hidden"
            title="Color"
          />
        </div>
      </div>
      <div className="w-px h-10 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.paragraph}</span>
        <div className="flex gap-1">
          <ToolBtn active={selectedEl?.style?.align === 'left'} title="Align left" onClick={() => onUpdateStyle({ align: 'left' })}><AlignLeft className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn active={selectedEl?.style?.align === 'center'} title="Align center" onClick={() => onUpdateStyle({ align: 'center' })}><AlignCenter className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn active={selectedEl?.style?.align === 'right'} title="Align right" onClick={() => onUpdateStyle({ align: 'right' })}><AlignRight className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn active={selectedEl?.style?.bullet} title="Bullets" onClick={() => onUpdateStyle({ bullet: !selectedEl?.style?.bullet, numbered: false })}><List className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn active={selectedEl?.style?.numbered} title="Numbering" onClick={() => onUpdateStyle({ numbered: !selectedEl?.style?.numbered, bullet: false })}><ListOrdered className="w-3.5 h-3.5" /></ToolBtn>
        </div>
      </div>
      <div className="w-px h-10 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.drawing}</span>
        <div className="flex gap-1">
          <ToolBtn title="Text box" onClick={() => onAddElement('text')}><Type className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Rectangle" onClick={() => onAddElement('rect')}><Square className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Ellipse" onClick={() => onAddElement('circle')}><Circle className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Line" onClick={() => onAddElement('line')}><Minus className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Arrow" onClick={() => onAddElement('arrow')}><ArrowRight className="w-3.5 h-3.5" /></ToolBtn>
        </div>
      </div>
      <div className="w-px h-10 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">{t.arrange}</span>
        <div className="flex gap-1">
          <ToolBtn title="Bring forward" onClick={onBringForward}><ArrowUp className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Send backward" onClick={onSendBackward}><ArrowDown className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title={t.group} onClick={onGroup}><Group className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title={t.ungroup} onClick={onUngroup}><Ungroup className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Delete" onClick={onDeleteSelected}><Trash2 className="w-3.5 h-3.5" /></ToolBtn>
        </div>
      </div>
      <div className="w-px h-10 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">Align</span>
        <div className="flex gap-1">
          <ToolBtn title="Align left" onClick={() => onAlign('left')}><AlignLeft className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Align center" onClick={() => onAlign('center')}><AlignVerticalJustifyCenter className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Align right" onClick={() => onAlign('right')}><AlignRight className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Align top" onClick={() => onAlign('top')}><AlignHorizontalJustifyCenter className="w-3.5 h-3.5 -rotate-90" /></ToolBtn>
          <ToolBtn title="Align middle" onClick={() => onAlign('middle')}><AlignVerticalJustifyCenter className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title="Align bottom" onClick={() => onAlign('bottom')}><AlignHorizontalJustifyCenter className="w-3.5 h-3.5 rotate-90" /></ToolBtn>
        </div>
      </div>
      <div className="w-px h-10 bg-ink-200" />
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold text-ink-400 uppercase">Transform</span>
        <div className="flex gap-1">
          <ToolBtn title={t.distributeH} onClick={() => onDistribute('h')}><MoveHorizontal className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title={t.distributeV} onClick={() => onDistribute('v')}><MoveVertical className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title={t.rotate} onClick={() => onRotate(90)}><RotateCw className="w-3.5 h-3.5" /></ToolBtn>
          <ToolBtn title={t.flipH} onClick={() => onFlip('h')}><FlipHorizontal className="w-3.5 h-3.5" /></ToolBtn>
        </div>
      </div>
    </div>
  );
}
