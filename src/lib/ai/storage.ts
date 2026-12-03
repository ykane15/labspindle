// =====================================================================
// CRUD helpers for AI providers and conversations (SQLite via sql.js).
// =====================================================================

import { query, run, saveDB } from '@/db';
import { obfuscate, deobfuscate } from './encryption';
import type { ChatMessage } from './providers';

export interface AIProviderRow {
  id: number;
  provider: string;
  api_key: string;
  base_url: string;
  model: string;
  mode: 'chat' | 'work';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AIConversationRow {
  id: number;
  provider_id: number | null;
  title: string;
  messages: ChatMessage[];
  created_at: string;
  updated_at: string;
}

function rowToProvider(r: any): AIProviderRow {
  return {
    id: r.id,
    provider: r.provider,
    api_key: deobfuscate(r.api_key),
    base_url: r.base_url,
    model: r.model,
    mode: r.mode,
    is_active: r.is_active === 1 || r.is_active === true,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

function rowToConversation(r: any): AIConversationRow {
  let messages: ChatMessage[] = [];
  try {
    messages = JSON.parse(r.messages || '[]');
  } catch {
    messages = [];
  }
  return {
    id: r.id,
    provider_id: r.provider_id,
    title: r.title,
    messages,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

// ---------- Providers ----------

export function addAIProvider(p: Omit<AIProviderRow, 'id' | 'created_at' | 'updated_at'>): number {
  const now = new Date().toISOString();
  run(
    `INSERT INTO ai_providers (provider, api_key, base_url, model, mode, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [p.provider, obfuscate(p.api_key), p.base_url, p.model, p.mode, p.is_active ? 1 : 0, now, now]
  );
  const id = Number(query('SELECT last_insert_rowid() AS id')[0]?.id);
  saveDB();
  return id;
}

export function updateAIProvider(id: number, p: Partial<AIProviderRow>): void {
  const fields: string[] = [];
  const values: any[] = [];
  if (p.provider !== undefined) { fields.push('provider = ?'); values.push(p.provider); }
  if (p.api_key !== undefined) { fields.push('api_key = ?'); values.push(obfuscate(p.api_key)); }
  if (p.base_url !== undefined) { fields.push('base_url = ?'); values.push(p.base_url); }
  if (p.model !== undefined) { fields.push('model = ?'); values.push(p.model); }
  if (p.mode !== undefined) { fields.push('mode = ?'); values.push(p.mode); }
  if (p.is_active !== undefined) { fields.push('is_active = ?'); values.push(p.is_active ? 1 : 0); }
  fields.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);
  run(`UPDATE ai_providers SET ${fields.join(', ')} WHERE id = ?`, values);
  saveDB();
}

export function deleteAIProvider(id: number): void {
  run('DELETE FROM ai_providers WHERE id = ?', [id]);
  saveDB();
}

export function listAIProviders(): AIProviderRow[] {
  return query('SELECT * FROM ai_providers ORDER BY created_at DESC').map(rowToProvider);
}

export function getAIProvider(id: number): AIProviderRow | null {
  const rows = query('SELECT * FROM ai_providers WHERE id = ?', [id]);
  return rows.length > 0 ? rowToProvider(rows[0]) : null;
}

export function getActiveAIProvider(): AIProviderRow | null {
  const rows = query('SELECT * FROM ai_providers WHERE is_active = 1 ORDER BY updated_at DESC LIMIT 1');
  return rows.length > 0 ? rowToProvider(rows[0]) : null;
}

// ---------- Conversations ----------

export function addAIConversation(c: Omit<AIConversationRow, 'id' | 'created_at' | 'updated_at'>): number {
  const now = new Date().toISOString();
  run(
    `INSERT INTO ai_conversations (provider_id, title, messages, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    [c.provider_id, c.title, JSON.stringify(c.messages), now, now]
  );
  const id = Number(query('SELECT last_insert_rowid() AS id')[0]?.id);
  saveDB();
  return id;
}

export function updateAIConversation(id: number, c: Partial<AIConversationRow>): void {
  const fields: string[] = [];
  const values: any[] = [];
  if (c.provider_id !== undefined) { fields.push('provider_id = ?'); values.push(c.provider_id); }
  if (c.title !== undefined) { fields.push('title = ?'); values.push(c.title); }
  if (c.messages !== undefined) { fields.push('messages = ?'); values.push(JSON.stringify(c.messages)); }
  fields.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);
  run(`UPDATE ai_conversations SET ${fields.join(', ')} WHERE id = ?`, values);
  saveDB();
}

export function deleteAIConversation(id: number): void {
  run('DELETE FROM ai_conversations WHERE id = ?', [id]);
  saveDB();
}

export function listAIConversations(): AIConversationRow[] {
  return query('SELECT * FROM ai_conversations ORDER BY updated_at DESC').map(rowToConversation);
}

export function getAIConversation(id: number): AIConversationRow | null {
  const rows = query('SELECT * FROM ai_conversations WHERE id = ?', [id]);
  return rows.length > 0 ? rowToConversation(rows[0]) : null;
}
