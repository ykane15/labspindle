// =====================================================================
// Tauri / browser environment helpers
// =====================================================================

import { normalizeSavePath } from './pathUtils';

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** Open a URL in the system browser (Tauri) or a new tab (browser). */
export async function openExternal(url: string): Promise<void> {
  if (isTauri()) {
    try {
      const { open } = await import('@tauri-apps/plugin-shell');
      await open(url);
      return;
    } catch {
      // fall through to window.open
    }
  }
  window.open(url, '_blank');
}

/**
 * Save a file. In Tauri: native save dialog + fs write (returns the chosen
 * absolute path). In a browser: anchor download to the Downloads folder
 * (returns the filename). Returns null if the user cancelled.
 */
export async function saveFile(
  defaultName: string,
  data: Uint8Array | Blob,
  filters?: { name: string; extensions: string[] }[]
): Promise<string | null> {
  if (isTauri()) {
    try {
      const { save } = await import('@tauri-apps/plugin-dialog');
      const { writeFile } = await import('@tauri-apps/plugin-fs');
      const rawPath = await save({
        defaultPath: defaultName,
        filters: filters || undefined,
      });
      if (!rawPath) return null; // user cancelled
      const path = normalizeSavePath(rawPath);
      const bytes = data instanceof Blob
        ? new Uint8Array(await data.arrayBuffer())
        : data;
      await writeFile(path, bytes);
      return path;
    } catch (err) {
      console.error('Tauri save failed, falling back to download:', err);
      // fall through to browser download
    }
  }
  const blob = data instanceof Blob ? data : new Blob([data as BlobPart]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return defaultName;
}
