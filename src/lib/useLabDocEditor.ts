// =====================================================================
// Shared hook for BoxOffice editor save/save-as/dirty tracking (M5f).
// Works with standard file formats (.docx, .pptx, .xlsx, .md, .txt, .py).
// The editor provides a produceFile() callback that returns the bytes,
// default name, and dialog filters for its native format.
// =====================================================================

import { useState, useCallback, useEffect, useRef } from 'react';
import { useStore } from '@/stores';
import type { Protocol, DocType } from '@/types';
import { isTauri } from './tauri';
import { normalizeSavePath } from './pathUtils';

export interface FilePayload {
  blob: Blob;
  defaultName: string;
  filters: { name: string; extensions: string[] }[];
}

interface UseLabDocEditorOptions {
  initial: Protocol | null;
  fileContent?: string;
  docType: DocType;
  /** Builds the file to save. `variant` selects an alternate format when the
   *  editor offers several Save As formats (e.g. 'csv', a language id). */
  produceFile: (variant?: string) => Promise<FilePayload>;
  onSave: (p: Partial<Protocol>) => void;
  /** Remote-backed documents (settings.remote): Cmd+S writes through this
   *  callback (ssh via the terminal session) instead of the local fs. */
  saveRemote?: (blob: Blob) => Promise<void>;
  /** When false, keyboard shortcuts and app-level menu events are ignored. */
  isActive?: boolean;
  /** Optional tab id so the parent can trigger a save via CustomEvent. */
  tabId?: string;
}

interface UseLabDocEditorReturn {
  dirty: boolean;
  markDirty: () => void;
  saving: boolean;
  saveNotice: string | null;
  handleSave: () => Promise<boolean>;
  /** `variant` picks an alternate Save As format. Non-string values (e.g. a
   *  React MouseEvent from onClick={handleSaveAs}) are ignored. */
  handleSaveAs: (variant?: unknown) => Promise<boolean>;
  showConfirm: boolean;
  confirmClose: (onProceed: () => void) => void;
  onConfirmSave: () => void;
  onConfirmDiscard: () => void;
  onConfirmCancel: () => void;
}

export function useLabDocEditor({
  initial,
  produceFile,
  onSave,
  saveRemote,
  isActive = true,
  tabId,
}: UseLabDocEditorOptions): UseLabDocEditorReturn {
  const settings = useStore((s) => s.settings);
  const lang = settings.language;

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);
  const produceFileRef = useRef(produceFile);
  const saveRemoteRef = useRef(saveRemote);
  // Remote-backed docs carry their server coordinates in settings.remote.
  const remoteMeta = (initial?.settings as any)?.remote as { host: string; path: string } | undefined;
  const remoteMetaRef = useRef(remoteMeta);

  useEffect(() => {
    produceFileRef.current = produceFile;
    saveRemoteRef.current = saveRemote;
    remoteMetaRef.current = remoteMeta;
  });

  const markDirty = useCallback(() => {
    setDirty(true);
  }, []);

  const showNotice = useCallback((msg: string) => {
    setSaveNotice(msg);
    setTimeout(() => setSaveNotice(null), 4000);
  }, []);

  const writeToPath = async (path: string, blob: Blob): Promise<void> => {
    if (!isTauri()) throw new Error('File save requires Tauri');
    const { writeFile } = await import('@tauri-apps/plugin-fs');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    await writeFile(path, bytes);
  };

  const pickSavePath = async (payload: FilePayload): Promise<string | null> => {
    if (!isTauri()) return null;
    const { save } = await import('@tauri-apps/plugin-dialog');
    const path = await save({
      defaultPath: payload.defaultName,
      filters: payload.filters,
    });
    return path ? normalizeSavePath(path) : null;
  };

  const saveToPath = async (path: string): Promise<boolean> => {
    const payload = await produceFileRef.current();
    await writeToPath(path, payload.blob);
    onSave({ filePath: path, description: '' });
    setDirty(false);
    return true;
  };

  const handleSave = useCallback(async (): Promise<boolean> => {
    // Remote-backed document: write back through the terminal's ssh session.
    const remote = remoteMetaRef.current;
    if (remote && saveRemoteRef.current) {
      setSaving(true);
      try {
        const payload = await produceFileRef.current();
        const text = await payload.blob.text();
        try {
          await saveRemoteRef.current(payload.blob);
        } catch (err: any) {
          // The server write failed — but the latest content is kept as the
          // library copy, so nothing is ever lost. Stay dirty.
          try { onSave({ description: text }); } catch { /* best effort */ }
          const msg = err?.message || String(err);
          showNotice(
            (lang === 'zh' ? '保存到服务器失败：' : 'Save to server failed: ') + msg +
            (lang === 'zh' ? '（最新内容已保留在文档库中）' : ' (latest content is kept in the library)')
          );
          return false;
        }
        // Crash-safety: the library copy always mirrors the last saved text.
        try { onSave({ description: text }); } catch { /* best effort */ }
        setDirty(false);
        showNotice(lang === 'zh' ? `已保存到 ${remote.host}` : `Saved to ${remote.host}`);
        return true;
      } finally {
        setSaving(false);
      }
    }
    if (!initial?.filePath) {
      // New or internal documents: Save becomes Save As.
      return handleSaveAsRef.current();
    }
    setSaving(true);
    try {
      const ok = await saveToPath(initial.filePath);
      showNotice(lang === 'zh' ? '已保存' : 'Saved');
      return ok;
    } catch (err: any) {
      const msg = err?.message || String(err);
      showNotice((lang === 'zh' ? '保存失败：' : 'Save failed: ') + msg);
      return false;
    } finally {
      setSaving(false);
    }
  }, [initial?.filePath, lang, showNotice, onSave]);

  const handleSaveAs = useCallback(async (variant?: unknown): Promise<boolean> => {
    const v = typeof variant === 'string' ? variant : undefined;
    const payload = await produceFileRef.current(v);
    const path = await pickSavePath(payload);
    if (!path) return false;
    setSaving(true);
    try {
      await writeToPath(path, payload.blob);
      onSave({ filePath: path, description: '' });
      setDirty(false);
      showNotice(lang === 'zh' ? '已保存为文件' : 'Saved as file');
      return true;
    } catch (err: any) {
      const msg = err?.message || String(err);
      showNotice((lang === 'zh' ? '保存失败：' : 'Save failed: ') + msg);
      return false;
    } finally {
      setSaving(false);
    }
  }, [lang, showNotice, onSave]);

  const handleSaveRef = useRef(handleSave);
  const handleSaveAsRef = useRef(handleSaveAs);
  useEffect(() => {
    handleSaveRef.current = handleSave;
    handleSaveAsRef.current = handleSaveAs;
  }, [handleSave, handleSaveAs]);

  // Keyboard shortcuts: Cmd/Ctrl+S (save) and Cmd/Ctrl+Shift+S (save as).
  // Only the active editor/tab responds so switching between tabs does not
  // trigger saves in background documents.
  useEffect(() => {
    if (!isActive) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (e.shiftKey) {
          handleSaveAsRef.current();
        } else {
          handleSaveRef.current();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isActive]);

  // App-level File → Save / Save As menu events (Tauri).
  // Only the active editor/tab responds so the menu targets the visible document.
  useEffect(() => {
    if (!isActive) return;
    let unlistenSave: (() => void) | undefined;
    let unlistenSaveAs: (() => void) | undefined;
    const setup = async () => {
      try {
        const { listen } = await import('@tauri-apps/api/event');
        unlistenSave = await listen('editor-save', () => handleSaveRef.current());
        unlistenSaveAs = await listen('editor-save-as', () => handleSaveAsRef.current());
      } catch {
        // Not running in Tauri — ignore
      }
    };
    setup();
    return () => {
      unlistenSave?.();
      unlistenSaveAs?.();
    };
  }, [isActive]);

  // Parent-driven save request (used by the tab bar's dirty close / pop-out).
  useEffect(() => {
    if (!tabId) return;
    const onRequest = (e: Event) => {
      const detail = (e as CustomEvent).detail as { tabId?: string } | undefined;
      if (detail?.tabId === tabId) {
        handleSaveRef.current();
      }
    };
    window.addEventListener('tab-save-request', onRequest);
    return () => window.removeEventListener('tab-save-request', onRequest);
  }, [tabId]);

  // Async parent-driven save request. The editor saves and reports back so the
  // caller can await completion before actions like pop-out.
  useEffect(() => {
    if (!tabId) return;
    const onRequest = async (e: Event) => {
      const detail = (e as CustomEvent).detail as { tabId?: string; requestId: string } | undefined;
      if (detail?.tabId !== tabId) return;
      const success = await handleSaveRef.current();
      window.dispatchEvent(new CustomEvent('tab-save-response', {
        detail: { requestId: detail.requestId, success },
      }));
    };
    window.addEventListener('tab-save-request-async', onRequest);
    return () => window.removeEventListener('tab-save-request-async', onRequest);
  }, [tabId]);

  const confirmClose = useCallback((onProceed: () => void) => {
    if (!dirty) {
      onProceed();
      return;
    }
    pendingActionRef.current = onProceed;
    setShowConfirm(true);
  }, [dirty]);

  const onConfirmSave = useCallback(async () => {
    const ok = await handleSaveRef.current();
    if (ok && pendingActionRef.current) {
      setShowConfirm(false);
      const action = pendingActionRef.current;
      pendingActionRef.current = null;
      action();
    }
  }, []);

  const onConfirmDiscard = useCallback(() => {
    setDirty(false);
    setShowConfirm(false);
    if (pendingActionRef.current) {
      const action = pendingActionRef.current;
      pendingActionRef.current = null;
      action();
    }
  }, []);

  const onConfirmCancel = useCallback(() => {
    setShowConfirm(false);
    pendingActionRef.current = null;
  }, []);

  return {
    dirty,
    markDirty,
    saving,
    saveNotice,
    handleSave,
    handleSaveAs,
    showConfirm,
    confirmClose,
    onConfirmSave,
    onConfirmDiscard,
    onConfirmCancel,
  };
}
