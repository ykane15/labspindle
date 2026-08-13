// =====================================================================
// LabSpindle 3.0 — File System Persistence Layer
// Uses Tauri native dialog + fs plugins for reliable desktop file access
// =====================================================================

import { save, open } from '@tauri-apps/plugin-dialog';
import { writeFile, readFile } from '@tauri-apps/plugin-fs';
import { exportDB, importDB, saveDB } from './index';

const FILE_PATH_KEY = 'labspindle_file_path';
const LEGACY_FILE_NAME_KEY = 'labspindle_file_name';

export async function hasFileHandle(): Promise<boolean> {
  return !!localStorage.getItem(FILE_PATH_KEY) || !!localStorage.getItem(LEGACY_FILE_NAME_KEY);
}

export async function pickSaveFile(): Promise<boolean> {
  try {
    const path = await save({
      defaultPath: 'my-research.labspindle',
      filters: [{ name: 'LabSpindle Database', extensions: ['labspindle'] }],
    });
    if (!path) return false;
    localStorage.setItem(FILE_PATH_KEY, path);
    localStorage.removeItem(LEGACY_FILE_NAME_KEY);
    await syncToDisk();
    return true;
  } catch (err) {
    console.error('Save dialog failed:', err);
    return false;
  }
}

export async function pickOpenFile(): Promise<boolean> {
  try {
    const selected = await open({
      multiple: false,
      filters: [{ name: 'LabSpindle Database', extensions: ['labspindle'] }],
    });
    if (!selected || Array.isArray(selected)) return false;
    const path = selected;
    localStorage.setItem(FILE_PATH_KEY, path);
    localStorage.removeItem(LEGACY_FILE_NAME_KEY);
    const data = await readFile(path);
    await importDB(data);
    return true;
  } catch (err) {
    console.error('Open dialog failed:', err);
    return false;
  }
}

export async function syncToDisk(): Promise<void> {
  const path = localStorage.getItem(FILE_PATH_KEY);
  if (!path) {
    await saveDB();
    return;
  }
  try {
    const data = exportDB();
    await writeFile(path, new Uint8Array(data));
  } catch (err) {
    console.error('Disk sync failed:', err);
    await saveDB();
  }
}

export async function restoreLastFile(): Promise<boolean> {
  return !!localStorage.getItem(FILE_PATH_KEY) || !!localStorage.getItem(LEGACY_FILE_NAME_KEY);
}
