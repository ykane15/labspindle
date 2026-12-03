// =====================================================================
// Header button for detached document windows (M5d + M5e).
// "Pop out" in the main window; "Return to main window" in a detached window.
// For file-backed documents the pop-out uses the file path so the detached
// window owns its file.
// =====================================================================

import { useState } from 'react';
import { ExternalLink, ArrowLeftToLine, Loader2 } from 'lucide-react';
import { useStore } from '@/stores';
import { popOutDocument, returnToMainWindow, returnAndReembed } from '@/lib/detachedWindow';

export function DetachedWindowButton({
  docId,
  filePath,
  onPoppedOut,
  onReturnToMain,
  inline = false,
}: {
  docId?: number;
  filePath?: string | null;
  onPoppedOut?: () => void;
  onReturnToMain?: () => void;
  inline?: boolean;
}) {
  const isDetached = useStore((s) => s.detachedMode);
  const lang = useStore((s) => s.settings.language);
  const [busy, setBusy] = useState(false);

  // In the inline tab workspace, pop-out is handled by the tab bar so the
  // editor header button is redundant and would bypass the awaited-save flow.
  if (inline && !isDetached) return null;

  if (isDetached) {
    const handleClick = () => {
      if (onReturnToMain) {
        onReturnToMain();
      } else if (docId) {
        returnAndReembed(docId);
      } else {
        returnToMainWindow();
      }
    };
    return (
      <button
        type="button"
        onClick={handleClick}
        className="btn-secondary text-xs py-1.5 px-2.5"
        title={lang === 'zh' ? '返回主窗口' : 'Return to main window'}
      >
        <ArrowLeftToLine className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{lang === 'zh' ? '返回主窗口' : 'Return'}</span>
      </button>
    );
  }

  if (!docId) return null;

  const handlePopOut = async () => {
    setBusy(true);
    try {
      await popOutDocument(docId, filePath || undefined);
      onPoppedOut?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handlePopOut}
      disabled={busy}
      className="btn-secondary text-xs py-1.5 px-2.5"
      title={lang === 'zh' ? '在独立窗口中打开' : 'Open in own window'}
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ExternalLink className="w-3.5 h-3.5" />}
      <span className="hidden sm:inline">{lang === 'zh' ? '弹出窗口' : 'Pop out'}</span>
    </button>
  );
}
