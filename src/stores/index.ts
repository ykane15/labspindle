// =====================================================================
// LabSpindle 3.0 — Zustand Store
// =====================================================================

import { create } from 'zustand';
import type { Project, Meeting, Goal, TimeBlock, LiteratureNote, Protocol, AppSettings, ViewId } from '@/types';
import { initDB, query, run, saveDB, toJSON, fromJSON } from '@/db';
import { syncToDisk } from '@/db/persistence';

interface AppState {
  // Navigation
  view: ViewId;
  setView: (view: ViewId) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;

  // Data
  projects: Project[];
  meetings: Meeting[];
  goals: Goal[];
  blocks: TimeBlock[];
  literature: LiteratureNote[];
  protocols: Protocol[];
  settings: AppSettings;

  // Loading
  initialized: boolean;
  init: () => Promise<void>;
  refresh: () => void;

  // Project actions
  addProject: (p: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateProject: (id: number, p: Partial<Project>) => void;
  deleteProject: (id: number) => void;

  // Meeting actions
  addMeeting: (m: Omit<Meeting, 'id' | 'createdAt'>) => void;
  updateMeeting: (id: number, m: Partial<Meeting>) => void;
  deleteMeeting: (id: number) => void;

  // Goal actions
  addGoal: (g: Omit<Goal, 'id' | 'createdAt'>) => void;
  updateGoal: (id: number, g: Partial<Goal>) => void;
  deleteGoal: (id: number) => void;

  // Block actions
  addBlock: (b: Omit<TimeBlock, 'id' | 'createdAt'>) => void;
  updateBlock: (id: number, b: Partial<TimeBlock>) => void;
  deleteBlock: (id: number) => void;

  // Literature actions
  addLiterature: (l: Omit<LiteratureNote, 'id' | 'createdAt'>) => void;
  updateLiterature: (id: number, l: Partial<LiteratureNote>) => void;
  deleteLiterature: (id: number) => void;

  // Protocol actions
  addProtocol: (p: Omit<Protocol, 'id' | 'createdAt'>) => void;
  updateProtocol: (id: number, p: Partial<Protocol>) => void;
  deleteProtocol: (id: number) => void;

  // Settings
  updateSettings: (s: Partial<AppSettings>) => void;
}

const defaultSettings: AppSettings = {
  language: 'en',
  theme: 'light',
  notifications: true,
  autoSync: true,
  autoBackup: true,
  backupInterval: 30,
  zoteroPort: 23119,
  aiProvider: 'none',
  aiApiKey: '',
  aiModel: '',
  aiOllamaUrl: 'http://localhost:11434',
};

function parseSettings(rows: any[]): AppSettings {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    language: (map.get('language') as 'en' | 'zh') || 'en',
    theme: (map.get('theme') as 'light' | 'dark' | 'sepia' | 'midnight' | 'forest') || 'light',
    notifications: map.get('notifications') === 'true',
    autoSync: map.get('auto_sync') !== 'false',
    autoBackup: map.get('auto_backup') === 'true',
    backupInterval: parseInt(map.get('backup_interval') || '30', 10),
    zoteroPort: parseInt(map.get('zotero_port') || '23119', 10),
    aiProvider: (map.get('ai_provider') as any) || 'none',
    aiApiKey: map.get('ai_api_key') || '',
    aiModel: map.get('ai_model') || '',
    aiOllamaUrl: map.get('ai_ollama_url') || 'http://localhost:11434',
  };
}

function conditionalSync(getState: () => AppState) {
  saveDB();
  if (getState().settings.autoSync) {
    syncToDisk();
  }
}

export const useStore = create<AppState>((set, get) => ({
  view: 'dashboard',
  setView: (view) => set({ view }),
  sidebarOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  sidebarCollapsed: false,
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),

  projects: [],
  meetings: [],
  goals: [],
  blocks: [],
  literature: [],
  protocols: [],
  settings: defaultSettings,
  initialized: false,

  init: async () => {
    await initDB();
    get().refresh();
    set({ initialized: true });
  },

  refresh: () => {
    const projRows = query('SELECT * FROM projects ORDER BY updated_at DESC');
    const meetRows = query('SELECT * FROM meetings ORDER BY date, time');
    const goalRows = query('SELECT * FROM goals ORDER BY target');
    const blockRows = query('SELECT * FROM time_blocks ORDER BY day, start');
    const litRows = query('SELECT * FROM literature_notes ORDER BY created_at DESC');
    const protRows = query('SELECT * FROM protocols ORDER BY created_at DESC');
    const settingRows = query('SELECT * FROM settings');

    set({
      projects: projRows.map((r) => ({
        id: r.id,
        title: r.title,
        stage: r.stage,
        priority: r.priority,
        start: r.start,
        deadline: r.deadline,
        notes: r.notes,
        parts: fromJSON(r.parts) || [],
        tags: fromJSON(r.tags) || [],
        doi: r.doi,
        zoteroKey: r.zotero_key,
        collaborators: fromJSON(r.collaborators) || [],
        attachments: fromJSON(r.attachments) || [],
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
      meetings: meetRows.map((r) => ({
        id: r.id,
        person: r.person,
        date: r.date,
        time: r.time,
        reminder: r.reminder,
        reminderFired: r.reminder_fired,
        agenda: fromJSON(r.agenda) || [],
        notes: r.notes,
        actions: fromJSON(r.actions) || [],
        createdAt: r.created_at,
      })),
      goals: goalRows.map((r) => ({
        id: r.id,
        skill: r.skill,
        why: r.why,
        start: r.start,
        target: r.target,
        outputs: fromJSON(r.outputs) || [],
        createdAt: r.created_at,
      })),
      blocks: blockRows.map((r) => ({
        id: r.id,
        day: r.day,
        start: r.start,
        end: r.end,
        title: r.title,
        type: r.type,
        createdAt: r.created_at,
      })),
      literature: litRows.map((r) => ({
        id: r.id,
        doi: r.doi,
        title: r.title,
        authors: r.authors,
        journal: r.journal,
        year: r.year,
        abstract: r.abstract,
        notes: r.notes,
        tags: fromJSON(r.tags) || [],
        projectId: r.project_id,
        createdAt: r.created_at,
      })),
      protocols: protRows.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        steps: fromJSON(r.steps) || [],
        category: r.category,
        tags: fromJSON(r.tags) || [],
        projectId: r.project_id,
        createdAt: r.created_at,
      })),
      settings: parseSettings(settingRows),
    });
  },

  addProject: (p) => {
    const now = new Date().toISOString();
    run(
      `INSERT INTO projects (title, stage, priority, start, deadline, notes, parts, tags, doi, zotero_key, collaborators, attachments, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [p.title, p.stage, p.priority, p.start, p.deadline, p.notes, toJSON(p.parts), toJSON(p.tags || []), p.doi || null, p.zoteroKey || null, toJSON(p.collaborators || []), toJSON(p.attachments || []), now, now]
    );
    conditionalSync(get);
    get().refresh();
  },

  updateProject: (id, p) => {
    const fields: string[] = [];
    const values: any[] = [];
    if (p.title !== undefined) { fields.push('title = ?'); values.push(p.title); }
    if (p.stage !== undefined) { fields.push('stage = ?'); values.push(p.stage); }
    if (p.priority !== undefined) { fields.push('priority = ?'); values.push(p.priority); }
    if (p.start !== undefined) { fields.push('start = ?'); values.push(p.start); }
    if (p.deadline !== undefined) { fields.push('deadline = ?'); values.push(p.deadline); }
    if (p.notes !== undefined) { fields.push('notes = ?'); values.push(p.notes); }
    if (p.parts !== undefined) { fields.push('parts = ?'); values.push(toJSON(p.parts)); }
    if (p.tags !== undefined) { fields.push('tags = ?'); values.push(toJSON(p.tags)); }
    if (p.doi !== undefined) { fields.push('doi = ?'); values.push(p.doi); }
    if (p.zoteroKey !== undefined) { fields.push('zotero_key = ?'); values.push(p.zoteroKey); }
    if (p.collaborators !== undefined) { fields.push('collaborators = ?'); values.push(toJSON(p.collaborators)); }
    if (p.attachments !== undefined) { fields.push('attachments = ?'); values.push(toJSON(p.attachments)); }
    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);
    run(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`, values);
    conditionalSync(get);
    get().refresh();
  },

  deleteProject: (id) => {
    run('DELETE FROM projects WHERE id = ?', [id]);
    conditionalSync(get);
    get().refresh();
  },

  addMeeting: (m) => {
    const now = new Date().toISOString();
    run(
      `INSERT INTO meetings (person, date, time, reminder, agenda, notes, actions, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [m.person, m.date, m.time, m.reminder, toJSON(m.agenda), m.notes, toJSON(m.actions), now]
    );
    conditionalSync(get);
    get().refresh();
  },

  updateMeeting: (id, m) => {
    const fields: string[] = [];
    const values: any[] = [];
    if (m.person !== undefined) { fields.push('person = ?'); values.push(m.person); }
    if (m.date !== undefined) { fields.push('date = ?'); values.push(m.date); }
    if (m.time !== undefined) { fields.push('time = ?'); values.push(m.time); }
    if (m.reminder !== undefined) { fields.push('reminder = ?'); values.push(m.reminder); }
    if (m.agenda !== undefined) { fields.push('agenda = ?'); values.push(toJSON(m.agenda)); }
    if (m.notes !== undefined) { fields.push('notes = ?'); values.push(m.notes); }
    if (m.actions !== undefined) { fields.push('actions = ?'); values.push(toJSON(m.actions)); }
    values.push(id);
    run(`UPDATE meetings SET ${fields.join(', ')} WHERE id = ?`, values);
    conditionalSync(get);
    get().refresh();
  },

  deleteMeeting: (id) => {
    run('DELETE FROM meetings WHERE id = ?', [id]);
    conditionalSync(get);
    get().refresh();
  },

  addGoal: (g) => {
    const now = new Date().toISOString();
    run(
      `INSERT INTO goals (skill, why, start, target, outputs, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [g.skill, g.why, g.start, g.target, toJSON(g.outputs), now]
    );
    conditionalSync(get);
    get().refresh();
  },

  updateGoal: (id, g) => {
    const fields: string[] = [];
    const values: any[] = [];
    if (g.skill !== undefined) { fields.push('skill = ?'); values.push(g.skill); }
    if (g.why !== undefined) { fields.push('why = ?'); values.push(g.why); }
    if (g.start !== undefined) { fields.push('start = ?'); values.push(g.start); }
    if (g.target !== undefined) { fields.push('target = ?'); values.push(g.target); }
    if (g.outputs !== undefined) { fields.push('outputs = ?'); values.push(toJSON(g.outputs)); }
    values.push(id);
    run(`UPDATE goals SET ${fields.join(', ')} WHERE id = ?`, values);
    conditionalSync(get);
    get().refresh();
  },

  deleteGoal: (id) => {
    run('DELETE FROM goals WHERE id = ?', [id]);
    conditionalSync(get);
    get().refresh();
  },

  addBlock: (b) => {
    const now = new Date().toISOString();
    run(
      `INSERT INTO time_blocks (day, start, end, title, type, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [b.day, b.start, b.end, b.title, b.type, now]
    );
    conditionalSync(get);
    get().refresh();
  },

  updateBlock: (id, b) => {
    const fields: string[] = [];
    const values: any[] = [];
    if (b.day !== undefined) { fields.push('day = ?'); values.push(b.day); }
    if (b.start !== undefined) { fields.push('start = ?'); values.push(b.start); }
    if (b.end !== undefined) { fields.push('end = ?'); values.push(b.end); }
    if (b.title !== undefined) { fields.push('title = ?'); values.push(b.title); }
    if (b.type !== undefined) { fields.push('type = ?'); values.push(b.type); }
    values.push(id);
    run(`UPDATE time_blocks SET ${fields.join(', ')} WHERE id = ?`, values);
    conditionalSync(get);
    get().refresh();
  },

  deleteBlock: (id) => {
    run('DELETE FROM time_blocks WHERE id = ?', [id]);
    conditionalSync(get);
    get().refresh();
  },

  addLiterature: (l) => {
    const now = new Date().toISOString();
    run(
      `INSERT INTO literature_notes (doi, title, authors, journal, year, abstract, notes, tags, project_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [l.doi, l.title, l.authors, l.journal, l.year, l.abstract, l.notes, toJSON(l.tags), l.projectId, now]
    );
    conditionalSync(get);
    get().refresh();
  },

  updateLiterature: (id, l) => {
    const fields: string[] = [];
    const values: any[] = [];
    if (l.doi !== undefined) { fields.push('doi = ?'); values.push(l.doi); }
    if (l.title !== undefined) { fields.push('title = ?'); values.push(l.title); }
    if (l.authors !== undefined) { fields.push('authors = ?'); values.push(l.authors); }
    if (l.journal !== undefined) { fields.push('journal = ?'); values.push(l.journal); }
    if (l.year !== undefined) { fields.push('year = ?'); values.push(l.year); }
    if (l.abstract !== undefined) { fields.push('abstract = ?'); values.push(l.abstract); }
    if (l.notes !== undefined) { fields.push('notes = ?'); values.push(l.notes); }
    if (l.tags !== undefined) { fields.push('tags = ?'); values.push(toJSON(l.tags)); }
    if (l.projectId !== undefined) { fields.push('project_id = ?'); values.push(l.projectId); }
    values.push(id);
    run(`UPDATE literature_notes SET ${fields.join(', ')} WHERE id = ?`, values);
    conditionalSync(get);
    get().refresh();
  },

  deleteLiterature: (id) => {
    run('DELETE FROM literature_notes WHERE id = ?', [id]);
    conditionalSync(get);
    get().refresh();
  },

  addProtocol: (p) => {
    const now = new Date().toISOString();
    run(
      `INSERT INTO protocols (title, description, steps, category, tags, project_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [p.title, p.description, toJSON(p.steps), p.category, toJSON(p.tags), p.projectId, now]
    );
    conditionalSync(get);
    get().refresh();
  },

  updateProtocol: (id, p) => {
    const fields: string[] = [];
    const values: any[] = [];
    if (p.title !== undefined) { fields.push('title = ?'); values.push(p.title); }
    if (p.description !== undefined) { fields.push('description = ?'); values.push(p.description); }
    if (p.steps !== undefined) { fields.push('steps = ?'); values.push(toJSON(p.steps)); }
    if (p.category !== undefined) { fields.push('category = ?'); values.push(p.category); }
    if (p.tags !== undefined) { fields.push('tags = ?'); values.push(toJSON(p.tags)); }
    if (p.projectId !== undefined) { fields.push('project_id = ?'); values.push(p.projectId); }
    values.push(id);
    run(`UPDATE protocols SET ${fields.join(', ')} WHERE id = ?`, values);
    conditionalSync(get);
    get().refresh();
  },

  deleteProtocol: (id) => {
    run('DELETE FROM protocols WHERE id = ?', [id]);
    conditionalSync(get);
    get().refresh();
  },

  updateSettings: (s) => {
    const entries = Object.entries(s);
    for (const [key, value] of entries) {
      const dbKey = key.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`);
      run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [dbKey, String(value)]);
    }
    conditionalSync(get);
    get().refresh();
  },
}));
