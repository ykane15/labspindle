// =====================================================================
// LabSpindle 1.0 — Core Types
// =====================================================================

export type Stage = 'idea' | 'prep' | 'active' | 'review' | 'revision' | 'done';
export type Priority = 'Low' | 'Medium' | 'High';
export type PartKind = 'Grant' | 'Experiment' | 'Data Analysis' | 'Manuscript' | 'Presentation' | 'Other';
export type ReminderOption = 'none' | '15m' | '1h' | '1d';
export type BlockType = 'deep' | 'writing' | 'meeting' | 'admin' | 'other';

export interface CheckItem {
  id: number;
  text: string;
  done: boolean;
}

export interface ProjectPart {
  id: number;
  kind: PartKind;
  text: string;
  done: boolean;
}

export interface Project {
  id: number;
  title: string;
  stage: Stage;
  priority: Priority;
  start: string; // YYYY-MM-DD or ''
  deadline: string; // YYYY-MM-DD or ''
  notes: string;
  parts: ProjectPart[];
  createdAt: string;
  updatedAt: string;
  tags?: string[];
  doi?: string;
  collaborators?: string[];
  attachments?: Attachment[];
}

export interface Meeting {
  id: number;
  person: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  reminder: ReminderOption;
  reminderFired: string | null; // ISO timestamp
  agenda: CheckItem[];
  notes: string;
  actions: CheckItem[];
  createdAt: string;
}

export interface Goal {
  id: number;
  skill: string;
  why: string;
  start: string; // YYYY-MM-DD or ''
  target: string; // YYYY-MM-DD
  outputs: CheckItem[];
  createdAt: string;
}

export interface TimeBlock {
  id: number;
  day: number; // 0=Monday...6=Sunday
  start: string; // HH:MM
  end: string; // HH:MM
  title: string;
  type: BlockType;
  createdAt: string;
}

export interface Attachment {
  id: number;
  name: string;
  path: string;
  type: string;
  size: number;
  createdAt: string;
}

export interface LiteratureNote {
  id: number;
  doi: string;
  title: string;
  authors: string;
  journal: string;
  year: string;
  abstract: string;
  notes: string;
  tags: string[];
  marked: boolean;
  projectId: number | null;
  /** Absolute path to the attached PDF copy inside the app data dir. */
  pdfPath: string | null;
  createdAt: string;
}

/** BoxOffice document formats. 'markdown' covers existing protocols.
 *  'code' is the unified code/data editor; 'text' and 'python' are legacy
 *  types kept so existing documents still open (rendered by CodeEditor). */
export type DocType = 'markdown' | 'word' | 'text' | 'python' | 'code' | 'spreadsheet' | 'slides';

/** Native on-disk document container format (.labdoc). */
export interface LabDocFile {
  version: number;
  docType: DocType;
  name: string;
  content: string;
  citationStyle?: string;
  metadata?: Record<string, any>;
}

export interface Protocol {
  id: number;
  title: string;
  description: string;
  steps: CheckItem[];
  category: string;
  tags: string[];
  projectId: number | null;
  docType: DocType;
  settings?: Record<string, any>;
  filePath?: string | null;
  createdAt: string;
}

export interface AppSettings {
  language: 'en' | 'zh';
  theme: 'light' | 'dark' | 'sepia' | 'midnight' | 'forest' | 'system';
  notifications: boolean;
  autoSync: boolean;
  autoBackup: boolean;
  backupInterval: number; // minutes
  aiProvider: 'openai' | 'claude' | 'ollama' | 'none';
  aiApiKey: string;
  aiModel: string;
  aiOllamaUrl: string;
}

export type ViewId = 'dashboard' | 'projects' | 'schedule' | 'literature' | 'protocols' | 'settings';

export const STAGES: { id: Stage; label: string; labelZh: string; color: string }[] = [
  { id: 'idea', label: 'Idea', labelZh: '想法', color: '#94a3b8' },
  { id: 'prep', label: 'Preparation', labelZh: '准备', color: '#60a5fa' },
  { id: 'active', label: 'Active', labelZh: '进行中', color: '#34d399' },
  { id: 'review', label: 'Review', labelZh: '审稿中', color: '#fbbf24' },
  { id: 'revision', label: 'Revision', labelZh: '修改中', color: '#f97316' },
  { id: 'done', label: 'Done', labelZh: '完成', color: '#22c55e' },
];

export const PART_KINDS: PartKind[] = ['Grant', 'Experiment', 'Data Analysis', 'Manuscript', 'Presentation', 'Other'];
export const PRIORITIES: Priority[] = ['Low', 'Medium', 'High'];
export const BLOCK_TYPES: { id: BlockType; label: string; color: string }[] = [
  { id: 'deep', label: 'Deep Work', color: '#0ea5e9' },
  { id: 'writing', label: 'Writing', color: '#8b5cf6' },
  { id: 'meeting', label: 'Meeting', color: '#f59e0b' },
  { id: 'admin', label: 'Admin', color: '#6b7280' },
  { id: 'other', label: 'Other', color: '#10b981' },
];
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DAYS_ZH = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
