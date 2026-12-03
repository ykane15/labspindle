// =====================================================================
// BoxOffice Word Editor — Citation Styles
// =====================================================================

export interface CitationStyle {
  id: 'apa' | 'mla' | 'chicago' | 'vancouver' | 'nature' | 'science' | 'cell';
  name: string;
  nameZh: string;
}

export const CITATION_STYLES: CitationStyle[] = [
  { id: 'apa', name: 'APA', nameZh: 'APA' },
  { id: 'mla', name: 'MLA', nameZh: 'MLA' },
  { id: 'chicago', name: 'Chicago', nameZh: 'Chicago' },
  { id: 'vancouver', name: 'Vancouver', nameZh: 'Vancouver' },
  { id: 'nature', name: 'Nature', nameZh: 'Nature' },
  { id: 'science', name: 'Science', nameZh: 'Science' },
  { id: 'cell', name: 'Cell', nameZh: 'Cell' },
];
