// =====================================================================
// BoxOffice Word Editor — Citation Formatter (in-text + bibliography)
// =====================================================================

import type { LiteratureNote } from '@/types';

function parseAuthors(authors: string): string[] {
  return authors
    .split(/[,;]/)
    .map((a) => a.trim())
    .filter(Boolean);
}

function firstAuthorSurname(authors: string): string {
  const list = parseAuthors(authors);
  if (list.length === 0) return 'Anonymous';
  const parts = list[0].split(/\s+/);
  return parts[parts.length - 1] || list[0];
}

function authorInitials(authors: string): string {
  return parseAuthors(authors)
    .map((name) => {
      const parts = name.trim().split(/\s+/);
      const surname = parts.pop() || '';
      const initials = parts
        .map((p) => (p ? `${p[0]}.` : ''))
        .join('');
      return initials ? `${surname}, ${initials}` : surname;
    })
    .join(', ');
}

function initialsOnly(authors: string): string {
  return parseAuthors(authors)
    .map((name) => {
      const parts = name.trim().split(/\s+/);
      const surname = parts.pop() || '';
      const initials = parts.map((p) => (p ? `${p[0]}` : '')).join('');
      return initials ? `${surname} ${initials}` : surname;
    })
    .join(', ');
}

function authorSurnames(authors: string): string[] {
  return parseAuthors(authors).map((name) => {
    const parts = name.trim().split(/\s+/);
    return parts[parts.length - 1] || name;
  });
}

function etAlSurname(authors: string): string {
  const surnames = authorSurnames(authors);
  if (surnames.length === 0) return 'Anonymous';
  if (surnames.length === 1) return surnames[0];
  if (surnames.length === 2) return `${surnames[0]} & ${surnames[1]}`;
  return `${surnames[0]} et al.`;
}

function authorYearSurnames(authors: string): string {
  const surnames = authorSurnames(authors);
  if (surnames.length === 0) return 'Anonymous';
  if (surnames.length === 1) return surnames[0];
  if (surnames.length === 2) return `${surnames[0]} & ${surnames[1]}`;
  return `${surnames[0]} et al.`;
}

/** In-text citation suitable for display inside the manuscript body. */
export function formatInTextCitation(
  literature: LiteratureNote,
  style: string,
  index?: number
): string {
  const { authors, year } = literature;
  const y = year || 'n.d.';

  switch (style) {
    case 'apa':
      return `(${authorYearSurnames(authors)}, ${y})`;
    case 'mla':
      return `(${authorSurnames(authors).join(', ')})`;
    case 'chicago':
      return `(${etAlSurname(authors)} ${y})`;
    case 'vancouver':
      return `[${index ?? '?'}]`;
    case 'nature':
      return `${index ?? '?'}`;
    case 'science':
      return `(${authorSurnames(authors).join(', ')}, ${y})`;
    case 'cell':
      return `(${authorYearSurnames(authors)}, ${y})`;
    default:
      return `(${authorYearSurnames(authors)}, ${y})`;
  }
}

/** Full bibliographic entry for the References / Bibliography section. */
export function formatBibliography(literature: LiteratureNote, style: string): string {
  const { authors, title, journal, year, doi } = literature;
  const y = year || 'n.d.';
  const j = journal || '';
  const d = doi || '';

  switch (style) {
    case 'apa': {
      const names = authorInitials(authors);
      return `${names}${names ? '.' : ''} (${y}). ${title}.${j ? ` ${j}.` : ''}${d ? ` https://doi.org/${d}` : ''}`;
    }
    case 'mla': {
      const names = authorInitials(authors);
      return `${names}. "${title}." ${j}, ${y}.${d ? ` DOI:${d}.` : ''}`;
    }
    case 'chicago': {
      const names = authorInitials(authors);
      return `${names}, "${title}," ${j} (${y}).${d ? ` DOI:${d}.` : ''}`;
    }
    case 'vancouver': {
      const names = initialsOnly(authors);
      return `${names}. ${title}. ${j}. ${y}${d ? `;doi:${d}` : ''}`;
    }
    case 'nature': {
      const surname = firstAuthorSurname(authors);
      const others = parseAuthors(authors).length > 1 ? ' et al.' : '';
      return `${surname}${others} ${title}. ${j} ${y}.${d ? ` doi:${d}` : ''}`;
    }
    case 'science': {
      const names = initialsOnly(authors);
      return `${names}, ${y}, ${title}, ${j}.${d ? ` doi:${d}` : ''}`;
    }
    case 'cell': {
      const names = authorInitials(authors);
      return `${names} (${y}). ${title}. ${j}.${d ? ` https://doi.org/${d}` : ''}`;
    }
    default: {
      const names = authorInitials(authors);
      return `${names} (${y}). ${title}. ${j}.${d ? ` doi:${d}` : ''}`;
    }
  }
}

/** @deprecated Use formatBibliography for full references or formatInTextCitation for inline citations. */
export function formatCitation(literature: LiteratureNote, style: string): string {
  return formatBibliography(literature, style);
}
