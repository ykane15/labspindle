// =====================================================================
// Detached document editor — full-window renderer for popped-out docs.
// Internal DB-backed docs still route saves through Tauri events to the
// main window. File-backed docs own their .labdoc path and save directly
// to disk; this component only forwards title/settings updates for them.
// =====================================================================

import { Suspense, lazy } from 'react';
import { useStore } from '@/stores';
import type { Protocol } from '@/types';
import { emitDetachedSave, returnToMainWindow } from '@/lib/detachedWindow';
import { WordEditor } from './editors/word/WordEditor';
import { ProtocolForm } from '@/components/protocols/Protocols';

const SpreadsheetEditor = lazy(() => import('./editors/SpreadsheetEditor').then((m) => ({ default: m.SpreadsheetEditor })));
const SlidesEditor = lazy(() => import('./editors/SlidesEditor').then((m) => ({ default: m.SlidesEditor })));
const CodeEditor = lazy(() => import('./editors/CodeEditor').then((m) => ({ default: m.CodeEditor })));

export function DetachedEditor({ doc, fileContent }: { doc: Protocol; fileContent?: string | null }) {
  const lang = useStore((s) => s.settings.language);

  const handleSave = (partial: Partial<Protocol>) => {
    if (doc.filePath) {
      // File-backed docs save content to disk inside the editor.
      // We do not forward content here to avoid touching the main DB.
      // Title/settings updates could be added later if needed.
      return;
    }
    emitDetachedSave(doc.id, partial);
  };

  const handleClose = () => {
    returnToMainWindow();
  };

  const commonProps = {
    initial: doc,
    // File-backed docs: content read from disk by the detached window itself.
    // Internal docs: content arrives in doc.description from the main window.
    fileContent: fileContent ?? (doc.filePath ? doc.description : undefined),
    onSave: handleSave,
    onClose: handleClose,
  };

  return (
    <div className="fixed inset-0 z-50 bg-[var(--bg-page)]">
      {doc.docType === 'markdown' && <ProtocolForm {...commonProps} />}
      {doc.docType === 'word' && <WordEditor {...commonProps} />}
      {(doc.docType === 'text' || doc.docType === 'python' || doc.docType === 'code') && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-page)]">
              <div className="card px-6 py-4 text-sm text-[var(--text-muted)]">
                {lang === 'zh' ? '加载代码编辑器…' : 'Loading code editor…'}
              </div>
            </div>
          }
        >
          <CodeEditor {...commonProps} />
        </Suspense>
      )}
      {doc.docType === 'spreadsheet' && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-page)]">
              <div className="card px-6 py-4 text-sm text-[var(--text-muted)]">
                {lang === 'zh' ? '加载表格编辑器…' : 'Loading spreadsheet editor…'}
              </div>
            </div>
          }
        >
          <SpreadsheetEditor {...commonProps} />
        </Suspense>
      )}
      {doc.docType === 'slides' && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-page)]">
              <div className="card px-6 py-4 text-sm text-[var(--text-muted)]">
                {lang === 'zh' ? '加载幻灯片编辑器…' : 'Loading slides editor…'}
              </div>
            </div>
          }
        >
          <SlidesEditor {...commonProps} />
        </Suspense>
      )}
    </div>
  );
}
