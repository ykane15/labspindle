// =====================================================================
// Detached document windows (M5d + M5e)
// Tauri v2 multi-window helpers. Two modes:
//   1. Internal (DB-backed): ?window=doc&id=<id>. Never opens SQLite;
//      requests doc + supporting data from main via events.
//   2. File-backed: ?window=doc&path=<abs-path>. Loads its own .labdoc
//      file directly; requests supporting data (literature/projects/settings)
//      from main once. Content saves go straight to disk.
// =====================================================================

import { useEffect, useState } from 'react';
import { useStore } from '@/stores';
import type { Protocol } from '@/types';
import { isTauri } from './tauri';
import { loadFileBackedDocument } from './labdoc';

export function isDetachedWindow(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('window') === 'doc' && (!!params.get('id') || !!params.get('path'));
}

export function getDetachedDocId(): number | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if (!id) return null;
  const n = Number(id);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function getDetachedDocPath(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get('path');
}

function buildDetachedUrl(id: number, filePath?: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set('window', 'doc');
  if (filePath) {
    url.searchParams.set('path', filePath);
  } else {
    url.searchParams.set('id', String(id));
  }
  return url.toString();
}

/** Create a detached native window for a document, or focus an existing one. */
export async function popOutDocument(id: number, filePath?: string): Promise<void> {
  if (!isTauri()) return;
  const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
  const label = `doc-${id}`;
  const existing = await WebviewWindow.getByLabel(label);
  if (existing) {
    await existing.setFocus();
    return;
  }
  const webview = new WebviewWindow(label, {
    url: buildDetachedUrl(id, filePath),
    title: filePath
      ? filePath.replace(/\\/g, '/').split('/').pop()?.replace(/\.labdoc$/i, '') || 'LabSpindle Document'
      : 'LabSpindle Document',
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 500,
    center: true,
    resizable: true,
    decorations: true,
    fullscreen: false,
    transparent: false,
  });
  webview.once('tauri://created', () => {});
  webview.once('tauri://error', (e) => {
    console.error('Detached window creation failed:', e);
  });
}

/** Close the current detached window and return focus to the main window. */
export async function returnToMainWindow(): Promise<void> {
  if (!isTauri()) return;
  const { getCurrentWebviewWindow } = await import('@tauri-apps/api/webviewWindow');
  const win = getCurrentWebviewWindow();
  await win.close();
}

/** Tell the main window to reopen this document, then close the detached window. */
export async function returnAndReembed(docId: number): Promise<void> {
  if (!isTauri()) return;
  const { emit } = await import('@tauri-apps/api/event');
  await emit('doc-return', { docId });
  await returnToMainWindow();
}

/** Emit a save payload from a detached window to the main window. Used for internal docs only. */
export async function emitDetachedSave(docId: number, partial: Partial<Protocol>): Promise<void> {
  if (!isTauri()) return;
  const { emit } = await import('@tauri-apps/api/event');
  await emit('doc-save', { docId, partial });
}

/** Request the document and supporting data from the main window. */
export async function emitDetachedRequest(payload: { docId?: number; path?: string }): Promise<void> {
  if (!isTauri()) return;
  const { emit } = await import('@tauri-apps/api/event');
  const { getCurrentWebviewWindow } = await import('@tauri-apps/api/webviewWindow');
  const win = getCurrentWebviewWindow();
  await emit('doc-request', { ...payload, windowLabel: win.label });
}

/** Hook used by the main window to answer detached-window requests. */
export function useDetachedMainSync() {
  useEffect(() => {
    if (!isTauri() || isDetachedWindow()) return;
    let cleanupFns: Array<() => void> = [];
    const setup = async () => {
      const { listen, emitTo } = await import('@tauri-apps/api/event');
      const unlistenRequest = await listen('doc-request', async (event: any) => {
        const { docId, path, windowLabel } = event.payload as {
          docId?: number;
          path?: string;
          windowLabel: string;
        };
        const state = useStore.getState();
        let protocol: Protocol | null = null;
        if (path) {
          try {
            const loaded = await loadFileBackedDocument(path);
            protocol = loaded.protocol;
          } catch (err: any) {
            emitTo(windowLabel, 'doc-error', { message: err?.message || String(err) });
            return;
          }
        } else if (docId) {
          protocol = state.protocols.find((p) => p.id === docId) || null;
        }
        if (!protocol) {
          emitTo(windowLabel, 'doc-error', { message: 'Document not found' });
          return;
        }
        emitTo(windowLabel, 'doc-response', {
          protocol,
          literature: state.literature,
          settings: state.settings,
          projects: state.projects,
        });
      });
      const unlistenSave = await listen('doc-save', (event: any) => {
        const { docId, partial } = event.payload as { docId: number; partial: Partial<Protocol> };
        useStore.getState().updateProtocol(docId, partial);
      });
      const unlistenReturn = await listen('doc-return', async (event: any) => {
        const { docId } = event.payload as { docId: number };
        useStore.getState().setPendingDetachedReturn(docId);
        try {
          const { getCurrentWebviewWindow } = await import('@tauri-apps/api/webviewWindow');
          const main = getCurrentWebviewWindow();
          await main.unminimize();
          await main.setFocus();
        } catch {
          // ignore in browser or if window is unavailable
        }
      });
      cleanupFns.push(unlistenRequest, unlistenSave, unlistenReturn);
    };
    setup();
    return () => { cleanupFns.forEach((f) => f()); };
  }, []);
}

/** Hook used by a detached window to bootstrap itself from the main window. */
export function useDetachedWindow() {
  const initDetached = useStore((s) => s.initDetached);
  const hydrateDetached = useStore((s) => s.hydrateDetached);
  const [ready, setReady] = useState(false);
  const [doc, setDoc] = useState<Protocol | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isDetachedWindow()) return;
    let cleanupFns: Array<() => void> = [];
    const setup = async () => {
      try {
        await initDetached();
        const [{ listen }, { getCurrentWebviewWindow }] = await Promise.all([
          import('@tauri-apps/api/event'),
          import('@tauri-apps/api/webviewWindow'),
        ]);
        const win = getCurrentWebviewWindow();

        // Path-based file-backed docs load their own content first.
        const path = getDetachedDocPath();
        let fileProtocol: Protocol | null = null;
        if (path) {
          try {
            const loaded = await loadFileBackedDocument(path);
            fileProtocol = loaded.protocol;
            setDoc(fileProtocol);
            setFileContent(loaded.content);
          } catch (err: any) {
            setError(err?.message || String(err));
            setReady(true);
            return;
          }
        }

        const unlistenResponse = await listen('doc-response', (event: any) => {
          const payload = event.payload as {
            protocol: Protocol;
            literature: any[];
            settings: any;
            projects: any[];
          };
          // For file-backed windows, prefer the locally loaded doc but keep its filePath.
          const merged = fileProtocol
            ? { ...fileProtocol, settings: payload.protocol.settings || fileProtocol.settings }
            : payload.protocol;
          hydrateDetached({
            protocol: merged,
            literature: payload.literature,
            settings: payload.settings,
            projects: payload.projects,
          });
          if (!fileProtocol) setDoc(payload.protocol);
          setReady(true);
        });
        const unlistenError = await listen('doc-error', (event: any) => {
          setError(event.payload?.message || 'Failed to load document');
          setReady(true);
        });
        const unlistenClosing = await listen('main-closing', () => {
          win.close().catch(() => {});
        });
        cleanupFns.push(unlistenResponse, unlistenError, unlistenClosing);

        const docId = getDetachedDocId();
        await emitDetachedRequest({ docId: docId || undefined, path: path || undefined });
      } catch (err: any) {
        setError(err?.message || String(err));
        setReady(true);
      }
    };
    setup();
    return () => { cleanupFns.forEach((f) => f()); };
  }, [initDetached, hydrateDetached]);

  return { isDetached: isDetachedWindow(), ready, doc, fileContent, error };
}
