// =====================================================================
// LabSpindle 3.0 — Utility Functions
// =====================================================================

import { differenceInDays, format, parseISO } from 'date-fns';

export function uid(): number {
  return Date.now() + Math.floor(Math.random() * 1000);
}

export function todayStr(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function nowStr(): string {
  return format(new Date(), 'HH:mm');
}

export function fmtDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    return format(parseISO(dateStr), 'MMM d, yyyy');
  } catch {
    return dateStr;
  }
}

export function fmtDateShort(dateStr: string): string {
  if (!dateStr) return '';
  try {
    return format(parseISO(dateStr), 'MMM d');
  } catch {
    return dateStr;
  }
}

export function daysUntil(dateStr: string): number | null {
  if (!dateStr) return null;
  try {
    const d = differenceInDays(parseISO(dateStr), new Date());
    return d;
  } catch {
    return null;
  }
}

export function currentWeekDates(): string[] {
  const today = new Date();
  const dayOfWeek = today.getDay(); // 0 = Sunday
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(today);
  monday.setDate(today.getDate() + mondayOffset);
  
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    dates.push(format(d, 'yyyy-MM-dd'));
  }
  return dates;
}

export function blockHours(block: { start: string; end: string }): number {
  const [sh, sm] = block.start.split(':').map(Number);
  const [eh, em] = block.end.split(':').map(Number);
  return (eh * 60 + em - sh * 60 - sm) / 60;
}

export function projectProgress(project: { stage: string; parts: { done: boolean }[] }): number {
  const stageWeights: Record<string, number> = {
    idea: 0, prep: 10, active: 30, review: 60, revision: 80, done: 100,
  };
  const stageProgress = stageWeights[project.stage] ?? 0;
  const totalParts = project.parts.length;
  const partsProgress = totalParts > 0
    ? (project.parts.filter((p) => p.done).length / totalParts) * 100
    : 0;
  return Math.round(stageProgress * 0.4 + partsProgress * 0.6);
}

export function typeStyle(type: string) {
  const map: Record<string, { bar: string; badge: string; label: string }> = {
    Grant: { bar: 'bg-amber-500', badge: 'bg-amber-50 text-amber-700 border border-amber-200', label: 'Grant' },
    Experiment: { bar: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700 border border-emerald-200', label: 'Experiment' },
    'Data Analysis': { bar: 'bg-violet-500', badge: 'bg-violet-50 text-violet-700 border border-violet-200', label: 'Data Analysis' },
    Manuscript: { bar: 'bg-sky-500', badge: 'bg-sky-50 text-sky-700 border border-sky-200', label: 'Manuscript' },
    Presentation: { bar: 'bg-rose-500', badge: 'bg-rose-50 text-rose-700 border border-rose-200', label: 'Presentation' },
    Other: { bar: 'bg-slate-400', badge: 'bg-slate-50 text-slate-700 border border-slate-200', label: 'Other' },
    Paper: { bar: 'bg-sky-500', badge: 'bg-sky-50 text-sky-700 border border-sky-200', label: 'Paper' },
  };
  return map[type] || map.Other;
}

export function priorityStyle(priority: string) {
  const map: Record<string, string> = {
    Low: 'bg-slate-100 text-slate-600 border border-slate-200',
    Medium: 'bg-amber-50 text-amber-700 border border-amber-200',
    High: 'bg-red-50 text-red-700 border border-red-200',
  };
  return map[priority] || map.Low;
}

export function countdownBadge(deadline: string): { text: string; cls: string } {
  const d = daysUntil(deadline);
  if (d === null) return { text: '', cls: '' };
  if (d < 0) return { text: 'Overdue', cls: 'bg-red-100 text-red-700' };
  if (d === 0) return { text: 'Today', cls: 'bg-red-50 text-red-600' };
  if (d <= 3) return { text: `${d}d`, cls: 'bg-amber-50 text-amber-700' };
  if (d <= 7) return { text: `${d}d`, cls: 'bg-blue-50 text-blue-700' };
  return { text: `${d}d`, cls: 'bg-slate-100 text-slate-500' };
}

export function downloadJSON(data: any, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadBinary(data: Uint8Array, filename: string) {
  const blob = new Blob([data], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
