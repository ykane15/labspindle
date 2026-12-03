// =====================================================================
// Comments panel for the Word editor — real anchored comments with
// replies and resolve, stored in the document's settings.
// =====================================================================

import { useState } from 'react';
import { X, Check, Trash2, MessageSquare, CornerDownRight } from 'lucide-react';

export interface CommentReply { text: string; date: string }
export interface CommentItem {
  id: string;
  text: string;
  excerpt: string;
  date: string;
  resolved: boolean;
  replies: CommentReply[];
}

export function CommentsPanel({ lang, comments, activeId, onJump, onResolve, onDelete, onReply, onClose }: {
  lang: 'en' | 'zh';
  comments: CommentItem[];
  activeId: string | null;
  onJump: (id: string) => void;
  onResolve: (id: string) => void;
  onDelete: (id: string) => void;
  onReply: (id: string, text: string) => void;
  onClose: () => void;
}) {
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const open = comments.filter((c) => !c.resolved);
  const resolved = comments.filter((c) => c.resolved);

  const renderComment = (c: CommentItem) => (
    <div
      key={c.id}
      className={`rounded-lg border p-2.5 text-xs transition-colors ${
        activeId === c.id ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : 'border-[var(--border-color)] bg-[var(--bg-card)]'
      } ${c.resolved ? 'opacity-60' : ''}`}
    >
      <button onClick={() => onJump(c.id)} className="w-full text-left">
        <p className="text-[10px] text-ink-400 truncate mb-1">“{c.excerpt}”</p>
        <p className="text-ink-900 whitespace-pre-wrap">{c.text}</p>
        <p className="text-[10px] text-ink-400 mt-1">{new Date(c.date).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US')}</p>
      </button>
      {c.replies.map((r, i) => (
        <div key={i} className="mt-1.5 pl-3 border-l-2 border-[var(--border-color)]">
          <p className="text-ink-700 whitespace-pre-wrap flex items-start gap-1">
            <CornerDownRight className="w-3 h-3 mt-0.5 shrink-0 text-ink-300" /> {r.text}
          </p>
          <p className="text-[10px] text-ink-400">{new Date(r.date).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US')}</p>
        </div>
      ))}
      <div className="flex items-center gap-1 mt-2">
        <button
          onClick={() => { setReplyFor(replyFor === c.id ? null : c.id); setReplyText(''); }}
          className="text-[10px] px-1.5 py-0.5 rounded hover:bg-[var(--bg-elevated)] text-ink-500"
        >
          {lang === 'zh' ? '回复' : 'Reply'}
        </button>
        <button
          onClick={() => onResolve(c.id)}
          className="text-[10px] px-1.5 py-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--success)] flex items-center gap-0.5"
        >
          <Check className="w-3 h-3" /> {c.resolved ? (lang === 'zh' ? '重新打开' : 'Reopen') : (lang === 'zh' ? '解决' : 'Resolve')}
        </button>
        <button
          onClick={() => onDelete(c.id)}
          className="text-[10px] px-1.5 py-0.5 rounded hover:bg-[var(--danger-soft)] text-[var(--danger)] flex items-center gap-0.5"
        >
          <Trash2 className="w-3 h-3" /> {lang === 'zh' ? '删除' : 'Delete'}
        </button>
      </div>
      {replyFor === c.id && (
        <div className="mt-2 flex gap-1">
          <input
            autoFocus
            className="input flex-1 text-xs py-1"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && replyText.trim()) {
                onReply(c.id, replyText.trim());
                setReplyFor(null);
              }
            }}
            placeholder={lang === 'zh' ? '回复…' : 'Reply…'}
          />
          <button
            onClick={() => { if (replyText.trim()) { onReply(c.id, replyText.trim()); setReplyFor(null); } }}
            className="btn-primary text-[10px] py-1 px-2"
          >
            {lang === 'zh' ? '发送' : 'Send'}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="w-72 border-l border-[var(--border-color)] bg-[var(--bg-page)] flex flex-col shrink-0">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-color)]">
        <span className="text-xs font-semibold text-ink-700 flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5" />
          {lang === 'zh' ? `批注 (${open.length})` : `Comments (${open.length})`}
        </span>
        <button onClick={onClose} className="text-ink-400 hover:text-ink-700"><X className="w-4 h-4" /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {comments.length === 0 && (
          <p className="text-xs text-ink-400 text-center py-6">
            {lang === 'zh' ? '选中文本后点击 审阅 → 新建 添加批注。' : 'Select text, then Review → New to add a comment.'}
          </p>
        )}
        {open.map(renderComment)}
        {resolved.length > 0 && (
          <>
            <p className="text-[10px] font-semibold text-ink-400 uppercase tracking-wide pt-2">
              {lang === 'zh' ? `已解决 (${resolved.length})` : `Resolved (${resolved.length})`}
            </p>
            {resolved.map(renderComment)}
          </>
        )}
      </div>
    </div>
  );
}
