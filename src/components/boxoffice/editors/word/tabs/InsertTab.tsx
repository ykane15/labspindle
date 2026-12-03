// =====================================================================
// BoxOffice Word Editor — Insert Tab (horizontal ribbon layout)
// =====================================================================

import { useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { Image, Table, Link, Sigma, Minus, Grid3X3, Omega, PanelTop, FileOutput, Footprints, Tag, Link2, Crop } from 'lucide-react';
import type { AcademicApi } from '../Ribbon';

interface Props {
  editor: Editor | null;
  lang: 'en' | 'zh';
  setEquationOpen: (v: boolean) => void;
  setLinkOpen: (v: boolean) => void;
  academic: AcademicApi;
}

const SPECIAL_CHARS = {
  greek: 'αβγδεζηθικλμνξοπρστυφχψωΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ',
  math: '±×÷∞∫∑∏√∂∆∇∈∉∼≈≠≤≥',
  arrows: '←→↑↓↔↕⇌⇒⇐⇑⇓',
  chemistry: '°Åμℓ→⇌²³⁻⁺',
};

function RibbonGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 shrink-0">
      <div className="flex items-center gap-1 flex-wrap">{children}</div>
      <p className="text-[9px] font-semibold text-ink-400 uppercase tracking-wide text-center">{title}</p>
    </div>
  );
}

function Divider() {
  return <div className="w-px h-10 bg-[var(--border-color)] shrink-0 mx-1" />;
}

export function InsertTab({ editor, lang, setEquationOpen, setLinkOpen, academic }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [imgUrl, setImgUrl] = useState('');
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [tableHeader, setTableHeader] = useState(true);

  if (!editor) return null;

  const insertImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editor) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl.startsWith('data:image/')) {
        editor.chain().focus().setImage({ src: dataUrl, alt: file.name }).run();
      }
    };
    reader.readAsDataURL(file);
    if (fileRef.current) fileRef.current.value = '';
  };

  const insertImageUrl = () => {
    const url = imgUrl.trim();
    if (!url || !editor) return;
    editor.chain().focus().setImage({ src: url }).run();
    setImgUrl('');
  };

  const insertTable = () => {
    editor.chain().focus().insertTable({ rows: tableRows, cols: tableCols, withHeaderRow: tableHeader }).run();
  };

  const insertChar = (ch: string) => {
    editor.chain().focus().insertContent(ch).run();
  };

  const inTable = editor.isActive('table');

  const Btn = ({ onClick, title: tip, children }: any) => (
    <button type="button" onClick={onClick} title={tip} className="p-1.5 rounded hover:bg-ink-100 text-ink-500 transition-colors">
      {children}
    </button>
  );

  return (
    <div className="px-2 py-1.5 flex items-start gap-1 overflow-x-auto">
      {/* Image */}
      <RibbonGroup title={lang === 'zh' ? '图片' : 'Image'}>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={insertImageFile} />
        <button onClick={() => fileRef.current?.click()} className="btn-secondary text-xs py-1 px-2"><Image className="w-3.5 h-3.5" /> {lang === 'zh' ? '上传' : 'Upload'}</button>
        <input className="input w-32 text-xs py-1" placeholder="https://..." value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} />
        <button onClick={insertImageUrl} className="btn-secondary text-xs py-1 px-2">{lang === 'zh' ? '插入' : 'Insert'}</button>
      </RibbonGroup>

      <Divider />

      {/* Table */}
      <RibbonGroup title={lang === 'zh' ? '表格' : 'Table'}>
        <Grid3X3 className="w-3.5 h-3.5 text-ink-400" />
        <input type="number" min={1} max={20} className="input w-12 text-xs py-1" value={tableRows} onChange={(e) => setTableRows(Number(e.target.value))} />
        <span className="text-ink-400 text-xs">×</span>
        <input type="number" min={1} max={20} className="input w-12 text-xs py-1" value={tableCols} onChange={(e) => setTableCols(Number(e.target.value))} />
        <label className="flex items-center gap-1 text-xs text-ink-600">
          <input type="checkbox" checked={tableHeader} onChange={(e) => setTableHeader(e.target.checked)} className="accent-spindle-600" />
          {lang === 'zh' ? '标题' : 'Header'}
        </label>
        <button onClick={insertTable} className="btn-secondary text-xs py-1 px-2"><Table className="w-3.5 h-3.5" /> {lang === 'zh' ? '插入' : 'Insert'}</button>
        {inTable && (
          <>
            <button onClick={() => editor.chain().focus().addRowAfter().run()} className="text-[10px] px-1 py-0.5 rounded hover:bg-ink-100 text-ink-500">+row</button>
            <button onClick={() => editor.chain().focus().deleteRow().run()} className="text-[10px] px-1 py-0.5 rounded hover:bg-ink-100 text-ink-500">-row</button>
            <button onClick={() => editor.chain().focus().addColumnAfter().run()} className="text-[10px] px-1 py-0.5 rounded hover:bg-ink-100 text-ink-500">+col</button>
            <button onClick={() => editor.chain().focus().deleteColumn().run()} className="text-[10px] px-1 py-0.5 rounded hover:bg-ink-100 text-ink-500">-col</button>
            <button onClick={() => editor.chain().focus().deleteTable().run()} className="text-[10px] px-1 py-0.5 rounded hover:bg-red-100 text-red-500">{lang === 'zh' ? '删表' : 'del'}</button>
          </>
        )}
      </RibbonGroup>

      <Divider />

      {/* Objects */}
      <RibbonGroup title={lang === 'zh' ? '对象' : 'Objects'}>
        <Btn onClick={() => setEquationOpen(true)} tip={lang === 'zh' ? '公式' : 'Equation'}><Sigma className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => setLinkOpen(true)} tip={lang === 'zh' ? '链接' : 'Link'}><Link className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().setHorizontalRule().run()} tip={lang === 'zh' ? '水平线' : 'Horizontal rule'}><Minus className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().setHardBreak().run()} tip={lang === 'zh' ? '换行' : 'Line break'}><PanelTop className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().insertPageBreak().run()} tip={lang === 'zh' ? '分页符' : 'Page break'}><FileOutput className="w-3.5 h-3.5" /></Btn>
      </RibbonGroup>

      <Divider />

      {/* Academic: footnotes, captions, cross-references */}
      <RibbonGroup title={lang === 'zh' ? '学术' : 'Academic'}>
        <Btn onClick={academic.openFootnote} tip={lang === 'zh' ? '插入脚注（双击脚注编号可编辑）' : 'Insert footnote (double-click its number to edit)'}><Footprints className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => academic.openCaption('figure')} tip={lang === 'zh' ? '插入图片标题（自动编号）' : 'Insert figure caption (auto-numbered)'}>
          <span className="flex items-center gap-0.5"><Tag className="w-3.5 h-3.5" /><span className="text-[9px]">Fig</span></span>
        </Btn>
        <Btn onClick={() => academic.openCaption('table')} tip={lang === 'zh' ? '插入表格标题（自动编号）' : 'Insert table caption (auto-numbered)'}>
          <span className="flex items-center gap-0.5"><Tag className="w-3.5 h-3.5" /><span className="text-[9px]">Tab</span></span>
        </Btn>
        <Btn onClick={academic.openCrossRef} tip={lang === 'zh' ? '插入交叉引用（图/表）' : 'Insert cross-reference (figure/table)'}><Link2 className="w-3.5 h-3.5" /></Btn>
      </RibbonGroup>

      <Divider />

      {/* Image tools */}
      <RibbonGroup title={lang === 'zh' ? '图片工具' : 'Image tools'}>
        <Btn onClick={academic.openCrop} tip={lang === 'zh' ? '裁剪选中的图片' : 'Crop selected image'}><Crop className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => academic.setImageWrap('none')} tip={lang === 'zh' ? '文字不换行（独立成行）' : 'No text wrap (own line)'}>
          <span className="text-[9px] font-semibold">{lang === 'zh' ? '独立' : 'Inline'}</span>
        </Btn>
        <Btn onClick={() => academic.setImageWrap('left')} tip={lang === 'zh' ? '图片居左，文字环绕' : 'Float left, text wraps'}>
          <span className="text-[9px] font-semibold">◧ {lang === 'zh' ? '左绕' : 'Left'}</span>
        </Btn>
        <Btn onClick={() => academic.setImageWrap('right')} tip={lang === 'zh' ? '图片居右，文字环绕' : 'Float right, text wraps'}>
          <span className="text-[9px] font-semibold">◨ {lang === 'zh' ? '右绕' : 'Right'}</span>
        </Btn>
      </RibbonGroup>

      <Divider />

      {/* Special Characters */}
      <RibbonGroup title={lang === 'zh' ? '特殊字符' : 'Symbols'}>
        <Omega className="w-3.5 h-3.5 text-ink-400" />
        {Object.entries(SPECIAL_CHARS).map(([group, chars]) => (
          <div key={group} className="flex flex-wrap gap-0.5 max-w-[200px]">
            {chars.split('').slice(0, 12).map((ch) => (
              <button
                key={ch}
                onClick={() => insertChar(ch)}
                className="w-6 h-6 rounded border border-[var(--border-color)] hover:border-spindle-400 hover:text-spindle-600 text-xs"
                title={ch}
              >
                {ch}
              </button>
            ))}
          </div>
        ))}
      </RibbonGroup>
    </div>
  );
}
