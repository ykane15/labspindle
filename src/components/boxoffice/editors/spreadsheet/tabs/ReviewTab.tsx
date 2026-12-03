// =====================================================================
// Review tab — comments, protect sheet, track changes
// =====================================================================

import { useState } from 'react';
import { MessageSquare, Lock, GitCompare } from 'lucide-react';
import type { TabProps } from '../types';

export function ReviewTab({
  activeCellRef,
  metadata,
  setMetadata,
  showNotice,
  lang,
}: TabProps) {
  const [comment, setComment] = useState('');
  const [showComment, setShowComment] = useState(false);
  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);
  const btn = 'btn-secondary text-[10px] py-1 px-2';

  const addComment = () => {
    const ref = activeCellRef.current || 'A1';
    setMetadata((prev) => ({
      ...prev,
      comments: {
        ...(prev.comments || {}),
        [ref]: [...(prev.comments?.[ref] || []), comment],
      },
    }));
    setComment('');
    setShowComment(false);
    showNotice(t('Comment added', '已添加批注'));
  };

  return (
    <div className="spreadsheet-toolbar flex items-center gap-3 px-3 py-2 overflow-x-auto">
      <button onClick={() => setShowComment(true)} className={btn}>
        <MessageSquare className="w-3 h-3" /> {t('Comment', '批注')}
      </button>
      <button
        onClick={() => {
          setMetadata((prev) => ({ ...prev, protected: !prev.protected }));
          showNotice(metadata.protected ? t('Sheet unprotected', '已取消保护工作表') : t('Sheet protected', '已保护工作表'));
        }}
        className={`${btn} ${metadata.protected ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary-soft)]' : ''}`}
      >
        <Lock className="w-3 h-3" /> {metadata.protected ? t('Unprotect', '取消保护') : t('Protect', '保护')}
      </button>
      <button
        onClick={() => {
          setMetadata((prev) => ({ ...prev, trackChanges: !prev.trackChanges }));
          showNotice(t('Track changes toggled', '修订已切换'));
        }}
        className={`${btn} ${metadata.trackChanges ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--primary-soft)]' : ''}`}
      >
        <GitCompare className="w-3 h-3" /> {t('Track Changes', '修订')}
      </button>

      {showComment && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/40" onClick={() => setShowComment(false)} />
          <div className="relative card p-4 w-80">
            <h4 className="text-sm font-semibold mb-2">{t('Add Comment', '添加批注')}</h4>
            <textarea
              className="textarea text-xs mb-2"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t('Comment text', '批注内容')}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowComment(false)} className="btn-ghost text-xs py-1">{t('Cancel', '取消')}</button>
              <button onClick={addComment} className="btn-primary text-xs py-1">{t('Add', '添加')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
