// =====================================================================
// LabSpindle 3.0 — Zotero Integration
// =====================================================================

import type { LiteratureNote } from '@/types';

const DEFAULT_ZOTERO_PORT = 23119;

export interface ZoteroItem {
  key: string;
  title: string;
  creators: { firstName?: string; lastName: string }[];
  date: string;
  DOI?: string;
  itemType: string;
}

export async function fetchZoteroItems(): Promise<ZoteroItem[]> {
  const port = parseInt(localStorage.getItem('labspindle_zotero_port') || String(DEFAULT_ZOTERO_PORT), 10);
  try {
    const res = await fetch(`http://127.0.0.1:${port}/users/0/items?format=json&limit=50`, { method: 'GET' });
    if (!res.ok) throw new Error('Zotero not available');
    const data = await res.json();
    return data.map((item: any) => ({
      key: item.key,
      title: item.data.title || '',
      creators: item.data.creators || [],
      date: item.data.date || '',
      DOI: item.data.DOI,
      itemType: item.data.itemType,
    }));
  } catch {
    return [];
  }
}

export async function fetchZoteroItemByKey(key: string): Promise<ZoteroItem | null> {
  const port = parseInt(localStorage.getItem('labspindle_zotero_port') || String(DEFAULT_ZOTERO_PORT), 10);
  try {
    const res = await fetch(`http://127.0.0.1:${port}/users/0/items/${key}?format=json`, { method: 'GET' });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      key: data.key,
      title: data.data.title || '',
      creators: data.data.creators || [],
      date: data.data.date || '',
      DOI: data.data.DOI,
      itemType: data.data.itemType,
    };
  } catch {
    return null;
  }
}

export function zoteroItemToLiterature(item: ZoteroItem): Omit<LiteratureNote, 'id' | 'createdAt'> {
  const authors = item.creators.map((c) => `${c.firstName || ''} ${c.lastName}`.trim()).join(', ');
  const year = item.date ? item.date.split('-')[0] : '';
  return {
    doi: item.DOI || '',
    title: item.title,
    authors,
    journal: '',
    year,
    abstract: '',
    notes: '',
    tags: [],
    projectId: null,
  };
}
