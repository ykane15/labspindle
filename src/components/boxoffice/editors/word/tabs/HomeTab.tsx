// =====================================================================
// BoxOffice Word Editor — Home Tab (horizontal ribbon layout)
// =====================================================================

import { useState, useCallback } from 'react';
import type { Editor } from '@tiptap/react';
import {
  Bold, Italic, Underline, Strikethrough, Subscript, Superscript,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, CheckSquare, Quote, Code, Type,
  IndentIncrease, IndentDecrease, Paintbrush, Scissors, Copy, ClipboardPaste, SwatchBook,
} from 'lucide-react';

interface Props {
  editor: Editor | null;
  lang: 'en' | 'zh';
  openStyles: () => void;
}

const PARAGRAPH_STYLES = [
  { key: 'normal', label: 'Normal', labelZh: '正文' },
  { key: 'h1', label: 'Heading 1', labelZh: '标题 1' },
  { key: 'h2', label: 'Heading 2', labelZh: '标题 2' },
  { key: 'h3', label: 'Heading 3', labelZh: '标题 3' },
  { key: 'title', label: 'Title', labelZh: '标题' },
  { key: 'subtitle', label: 'Subtitle', labelZh: '副标题' },
  { key: 'caption', label: 'Caption', labelZh: '题注' },
  { key: 'blockquote', label: 'Blockquote', labelZh: '引用' },
  { key: 'code', label: 'Code Block', labelZh: '代码块' },
];

const FONT_FAMILIES = ['Georgia', 'Arial', 'Helvetica', 'Times New Roman', 'Courier New', 'Inter', '宋体', '黑体'];
const LINE_SPACING = [
  { key: '1', label: 'Single', labelZh: '单倍' },
  { key: '1.5', label: '1.5 Lines', labelZh: '1.5 倍' },
  { key: '2', label: 'Double', labelZh: '双倍' },
];

function RibbonGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 shrink-0">
      <div className="flex items-center gap-1">{children}</div>
      <p className="text-[9px] font-semibold text-ink-400 uppercase tracking-wide text-center">{title}</p>
    </div>
  );
}

function Divider() {
  return <div className="w-px h-10 bg-[var(--border-color)] shrink-0 mx-1" />;
}

export function HomeTab({ editor, lang, openStyles }: Props) {
  const [formatPainter, setFormatPainter] = useState<{ marks?: any[]; nodeType?: string } | null>(null);
  const [fontSize, setFontSize] = useState('14');

  const applyStyle = (key: string) => {
    if (!editor) return;
    switch (key) {
      case 'normal':
        editor.chain().focus().setParagraph().run();
        break;
      case 'h1':
        editor.chain().focus().toggleHeading({ level: 1 }).run();
        break;
      case 'h2':
        editor.chain().focus().toggleHeading({ level: 2 }).run();
        break;
      case 'h3':
        editor.chain().focus().toggleHeading({ level: 3 }).run();
        break;
      case 'title':
        editor.chain().focus().toggleHeading({ level: 1 }).run();
        break;
      case 'subtitle':
        editor.chain().focus().toggleHeading({ level: 2 }).run();
        break;
      case 'caption':
        editor.chain().focus().setParagraph().setFontSize('12px').run();
        break;
      case 'blockquote':
        editor.chain().focus().toggleBlockquote().run();
        break;
      case 'code':
        editor.chain().focus().toggleCodeBlock().run();
        break;
    }
  };

  const applyLineSpacing = (val: string) => {
    if (!editor) return;
    editor.chain().focus().setMark('textStyle', { lineHeight: val }).run();
  };

  const copyFormat = useCallback(() => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    if (from === to) return;
    const marks: any[] = [];
    editor.state.doc.nodesBetween(from, to, (node) => {
      marks.push(...(node.marks || []));
    });
    setFormatPainter({ marks, nodeType: editor.state.doc.resolve(from).parent.type.name });
  }, [editor]);

  const pasteFormat = useCallback(() => {
    if (!editor || !formatPainter) return;
    const chain = editor.chain().focus();
    if (formatPainter.marks) {
      for (const m of formatPainter.marks) {
        if (m.type.name === 'bold') chain.toggleBold();
        if (m.type.name === 'italic') chain.toggleItalic();
        if (m.type.name === 'underline') chain.toggleUnderline();
        if (m.type.name === 'strike') chain.toggleStrike();
        if (m.type.name === 'subscript') chain.toggleSubscript();
        if (m.type.name === 'superscript') chain.toggleSuperscript();
      }
    }
    chain.run();
    setFormatPainter(null);
  }, [editor, formatPainter]);

  if (!editor) return null;

  const Btn = ({ onClick, active, title: tip, children, disabled }: any) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={tip}
      className={`p-1.5 rounded transition-colors ${active ? 'bg-spindle-100 text-spindle-700' : 'hover:bg-ink-100 text-ink-500'} ${disabled ? 'opacity-40' : ''}`}
    >
      {children}
    </button>
  );

  const currentStyle = editor.isActive('heading', { level: 1 })
    ? 'h1'
    : editor.isActive('heading', { level: 2 })
    ? 'h2'
    : editor.isActive('heading', { level: 3 })
    ? 'h3'
    : editor.isActive('blockquote')
    ? 'blockquote'
    : editor.isActive('codeBlock')
    ? 'code'
    : 'normal';

  return (
    <div className="px-2 py-1.5 flex items-start gap-1 overflow-x-auto">
      {/* Clipboard */}
      <RibbonGroup title={lang === 'zh' ? '剪贴板' : 'Clipboard'}>
        <Btn onClick={() => document.execCommand('cut')} tip={lang === 'zh' ? '剪切' : 'Cut'}><Scissors className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => document.execCommand('copy')} tip={lang === 'zh' ? '复制' : 'Copy'}><Copy className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => document.execCommand('paste')} tip={lang === 'zh' ? '粘贴' : 'Paste'}><ClipboardPaste className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={copyFormat} active={!!formatPainter} tip={lang === 'zh' ? '格式刷' : 'Format Painter'}><Paintbrush className="w-3.5 h-3.5" /></Btn>
        {formatPainter && <Btn onClick={pasteFormat} tip={lang === 'zh' ? '应用格式' : 'Apply Format'}><Paintbrush className="w-3.5 h-3.5 text-spindle-600" /></Btn>}
        <Btn onClick={openStyles} tip={lang === 'zh' ? '自定义样式（保存/应用段落格式）' : 'Custom styles (save/apply paragraph formatting)'}><SwatchBook className="w-3.5 h-3.5" /></Btn>
      </RibbonGroup>

      <Divider />

      {/* Font */}
      <RibbonGroup title={lang === 'zh' ? '字体' : 'Font'}>
        <select className="select w-28 text-xs" value={currentStyle} onChange={(e) => applyStyle(e.target.value)}>
          {PARAGRAPH_STYLES.map((s) => (
            <option key={s.key} value={s.key}>{lang === 'zh' ? s.labelZh : s.label}</option>
          ))}
        </select>
        <select
          className="select w-28 text-xs"
          value={editor.getAttributes('textStyle').fontFamily || 'Georgia'}
          onChange={(e) => editor.chain().focus().setFontFamily(e.target.value).run()}
        >
          {FONT_FAMILIES.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <div className="flex items-center gap-1">
          <Type className="w-3.5 h-3.5 text-ink-400" />
          <input
            type="number"
            min={8}
            max={72}
            className="input w-14 text-xs py-1"
            value={fontSize}
            onChange={(e) => setFontSize(e.target.value)}
            onBlur={() => editor.chain().focus().setFontSize(`${fontSize}px`).run()}
            onKeyDown={(e) => e.key === 'Enter' && editor.chain().focus().setFontSize(`${fontSize}px`).run()}
          />
        </div>
        <Btn onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive('bold')} tip={lang === 'zh' ? '粗体' : 'Bold'}><Bold className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive('italic')} tip={lang === 'zh' ? '斜体' : 'Italic'}><Italic className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().toggleUnderline().run()} active={editor.isActive('underline')} tip={lang === 'zh' ? '下划线' : 'Underline'}><Underline className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().toggleStrike().run()} active={editor.isActive('strike')} tip={lang === 'zh' ? '删除线' : 'Strikethrough'}><Strikethrough className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().toggleSubscript().run()} active={editor.isActive('subscript')} tip={lang === 'zh' ? '下标' : 'Subscript'}><Subscript className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().toggleSuperscript().run()} active={editor.isActive('superscript')} tip={lang === 'zh' ? '上标' : 'Superscript'}><Superscript className="w-3.5 h-3.5" /></Btn>
        <label className="flex items-center p-1 rounded hover:bg-ink-100 cursor-pointer" title={lang === 'zh' ? '字体颜色' : 'Font color'}>
          <input
            type="color"
            className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer"
            value={editor.getAttributes('textStyle').color || '#0f172a'}
            onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
          />
        </label>
        <label className="flex items-center p-1 rounded hover:bg-ink-100 cursor-pointer" title={lang === 'zh' ? '高亮颜色' : 'Highlight color'}>
          <input
            type="color"
            className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer"
            value={editor.getAttributes('highlight').color || '#fef08a'}
            onChange={(e) => editor.chain().focus().toggleHighlight({ color: e.target.value }).run()}
          />
        </label>
      </RibbonGroup>

      <Divider />

      {/* Paragraph */}
      <RibbonGroup title={lang === 'zh' ? '段落' : 'Paragraph'}>
        <Btn onClick={() => editor.chain().focus().setTextAlign('left').run()} active={editor.isActive({ textAlign: 'left' })} tip={lang === 'zh' ? '左对齐' : 'Align left'}><AlignLeft className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().setTextAlign('center').run()} active={editor.isActive({ textAlign: 'center' })} tip={lang === 'zh' ? '居中' : 'Align center'}><AlignCenter className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().setTextAlign('right').run()} active={editor.isActive({ textAlign: 'right' })} tip={lang === 'zh' ? '右对齐' : 'Align right'}><AlignRight className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().setTextAlign('justify').run()} active={editor.isActive({ textAlign: 'justify' })} tip={lang === 'zh' ? '两端对齐' : 'Justify'}><AlignJustify className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive('bulletList')} tip={lang === 'zh' ? '项目符号' : 'Bullet list'}><List className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().toggleOrderedList().run()} active={editor.isActive('orderedList')} tip={lang === 'zh' ? '编号列表' : 'Numbered list'}><ListOrdered className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().toggleTaskList().run()} active={editor.isActive('taskList')} tip={lang === 'zh' ? '任务清单' : 'Checklist'}><CheckSquare className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().toggleBlockquote().run()} active={editor.isActive('blockquote')} tip={lang === 'zh' ? '引用' : 'Blockquote'}><Quote className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().toggleCodeBlock().run()} active={editor.isActive('codeBlock')} tip={lang === 'zh' ? '代码块' : 'Code block'}><Code className="w-3.5 h-3.5" /></Btn>
      </RibbonGroup>

      <Divider />

      {/* Indent & Spacing */}
      <RibbonGroup title={lang === 'zh' ? '缩进与间距' : 'Indent & Spacing'}>
        <Btn onClick={() => editor.chain().focus().sinkListItem('listItem').run()} tip={lang === 'zh' ? '增加缩进' : 'Increase indent'}><IndentIncrease className="w-3.5 h-3.5" /></Btn>
        <Btn onClick={() => editor.chain().focus().liftListItem('listItem').run()} tip={lang === 'zh' ? '减少缩进' : 'Decrease indent'}><IndentDecrease className="w-3.5 h-3.5" /></Btn>
        <select className="select w-24 text-xs" onChange={(e) => applyLineSpacing(e.target.value)}>
          {LINE_SPACING.map((s) => (
            <option key={s.key} value={s.key}>{lang === 'zh' ? s.labelZh : s.label}</option>
          ))}
        </select>
      </RibbonGroup>
    </div>
  );
}
