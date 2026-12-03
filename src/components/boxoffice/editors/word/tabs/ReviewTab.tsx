// =====================================================================
// BoxOffice Word Editor — Review Tab (real proofing/tracking/comments)
// =====================================================================

import type { Editor } from '@tiptap/react';
import {
  Search, FileDigit, ToggleLeft, ToggleRight,
  CheckCheck, XCircle, MessageSquarePlus, MessageSquare,
  BookCheck, ChevronLeft, ChevronRight, Check, X,
} from 'lucide-react';
import type { AcademicApi } from '../Ribbon';

interface Props {
  editor: Editor | null;
  lang: 'en' | 'zh';
  setFindReplaceOpen: (v: boolean) => void;
  setNotice: (msg: string | null) => void;
  academic: AcademicApi;
}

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

export function ReviewTab({ editor, lang, setFindReplaceOpen, setNotice, academic }: Props) {
  if (!editor) return null;

  const chars = editor.storage?.characterCount?.characters?.() ?? 0;
  const words = editor.storage?.characterCount?.words?.() ?? 0;

  const show = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 5000);
  };

  const run = (fn: () => boolean, okMsg: string, failMsg: string) => {
    const done = fn();
    show(done ? okMsg : failMsg);
  };

  const Btn = ({
    onClick, active, disabled, icon: Icon, children,
  }: { onClick: () => void; active?: boolean; disabled?: boolean; icon?: any; children: React.ReactNode }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`btn-secondary text-xs py-1 px-2 inline-flex items-center gap-1 ${
        active ? 'bg-spindle-100 text-spindle-700 border-spindle-300' : ''
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      {Icon && <Icon className="w-3.5 h-3.5" />}
      {children}
    </button>
  );

  return (
    <div className="px-2 py-1.5 flex items-start gap-1 overflow-x-auto">
      {/* Proofing */}
      <RibbonGroup title={lang === 'zh' ? '校对' : 'Proofing'}>
        <div className="flex items-center gap-1 bg-[var(--bg-elevated)] rounded-md px-2 py-1 border border-[var(--border-color)]">
          <FileDigit className="w-3.5 h-3.5 text-ink-400" />
          <span className="text-xs text-ink-600">{words}w · {chars}c</span>
        </div>
        <Btn onClick={() => setFindReplaceOpen(true)} icon={Search}>
          {lang === 'zh' ? '查找' : 'Find'}
        </Btn>
        <Btn onClick={academic.toggleSpellcheck} active={academic.spellOn} icon={BookCheck}>
          {lang === 'zh'
            ? (academic.spellOn ? '拼写检查：开' : '拼写检查：关')
            : `Spelling: ${academic.spellOn ? 'on' : 'off'}`}
        </Btn>
      </RibbonGroup>

      <Divider />

      {/* Tracking */}
      <RibbonGroup title={lang === 'zh' ? '修订' : 'Tracking'}>
        <Btn onClick={academic.toggleTrack} active={academic.trackOn} icon={academic.trackOn ? ToggleRight : ToggleLeft}>
          {academic.trackOn ? (lang === 'zh' ? '修订：开' : 'Track: on') : (lang === 'zh' ? '修订：关' : 'Track: off')}
        </Btn>
        <Btn
          onClick={() => run(() => (editor.commands as any).gotoChange(-1), lang === 'zh' ? '上一处修订' : 'Previous change', lang === 'zh' ? '没有修订' : 'No changes')}
          icon={ChevronLeft}
        >
          {lang === 'zh' ? '上一处' : 'Prev'}
        </Btn>
        <Btn
          onClick={() => run(() => (editor.commands as any).gotoChange(1), lang === 'zh' ? '下一处修订' : 'Next change', lang === 'zh' ? '没有修订' : 'No changes')}
          icon={ChevronRight}
        >
          {lang === 'zh' ? '下一处' : 'Next'}
        </Btn>
        <Btn
          onClick={() => run(() => (editor.commands as any).acceptChangeAtSelection(), lang === 'zh' ? '已接受此修订' : 'Change accepted', lang === 'zh' ? '光标处没有修订' : 'No change at cursor')}
          icon={Check}
        >
          {lang === 'zh' ? '接受' : 'Accept'}
        </Btn>
        <Btn
          onClick={() => run(() => (editor.commands as any).rejectChangeAtSelection(), lang === 'zh' ? '已拒绝此修订' : 'Change rejected', lang === 'zh' ? '光标处没有修订' : 'No change at cursor')}
          icon={X}
        >
          {lang === 'zh' ? '拒绝' : 'Reject'}
        </Btn>
        <Btn
          onClick={() => run(() => (editor.commands as any).acceptAllChanges(), lang === 'zh' ? '已接受所有修订' : 'All changes accepted', lang === 'zh' ? '没有修订' : 'No changes')}
          icon={CheckCheck}
        >
          {lang === 'zh' ? '全部接受' : 'Accept All'}
        </Btn>
        <Btn
          onClick={() => run(() => (editor.commands as any).rejectAllChanges(), lang === 'zh' ? '已拒绝所有修订' : 'All changes rejected', lang === 'zh' ? '没有修订' : 'No changes')}
          icon={XCircle}
        >
          {lang === 'zh' ? '全部拒绝' : 'Reject All'}
        </Btn>
      </RibbonGroup>

      <Divider />

      {/* Comments */}
      <RibbonGroup title={lang === 'zh' ? '批注' : 'Comments'}>
        <Btn onClick={academic.openCommentDialog} icon={MessageSquarePlus}>
          {lang === 'zh' ? '新建批注' : 'New Comment'}
        </Btn>
        <Btn onClick={academic.toggleCommentsPanel} active={academic.commentsOpen} icon={MessageSquare}>
          {lang === 'zh'
            ? `面板 (${academic.openCommentsCount})`
            : `Panel (${academic.openCommentsCount})`}
        </Btn>
      </RibbonGroup>
    </div>
  );
}
