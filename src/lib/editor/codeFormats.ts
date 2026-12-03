// =====================================================================
// Code Editor format registry — pure data, no CodeMirror imports, so it
// can be used from eager modules (fileFormats.ts, BoxOffice) without
// pulling the editor chunk into the initial bundle.
//
// Covers the everyday data-analysis / bioinformatics formats:
// scripts (Python, bash, R, Perl, SQL, PowerShell, batch), markup
// (JSON, XML, LaTeX, INI), and bio data (FASTA, FASTQ, VCF, BED,
// GFF/GTF, GenBank, EMBL, Newick, NEXUS, PHYLIP, Clustal, MAF, AXT,
// PDB, TSV, GCT, GMT, WIG, bedGraph, GAF).
// Markdown (.md) stays with the Markdown editor; .csv stays with the
// Spreadsheet editor — both open from the same Open File dialog.
// =====================================================================

export interface CodeLangInfo {
  /** Stable id, also used as the CodeMirror mode key. */
  id: string;
  label: string;
  /** Known extensions, lowercase, no dot. First entry is the Save As default. */
  extensions: string[];
}

export const CODE_LANGUAGES: CodeLangInfo[] = [
  { id: 'plaintext', label: 'Plain Text', extensions: ['txt', 'text', 'log'] },
  { id: 'python', label: 'Python', extensions: ['py', 'pyw'] },
  { id: 'bash', label: 'Bash / Shell', extensions: ['sh', 'bash', 'zsh', 'command'] },
  { id: 'r', label: 'R', extensions: ['r'] },
  { id: 'perl', label: 'Perl', extensions: ['pl', 'pm'] },
  { id: 'sql', label: 'SQL', extensions: ['sql'] },
  { id: 'latex', label: 'LaTeX', extensions: ['tex', 'sty', 'cls', 'bib'] },
  { id: 'json', label: 'JSON', extensions: ['json', 'jsonl'] },
  { id: 'xml', label: 'XML (SBML / NeXML / phyloXML)', extensions: ['xml', 'sbml'] },
  { id: 'ini', label: 'INI / Config', extensions: ['ini', 'cfg', 'conf', 'properties', 'reg'] },
  { id: 'batch', label: 'Windows Batch', extensions: ['bat', 'cmd'] },
  { id: 'powershell', label: 'PowerShell', extensions: ['ps1', 'psm1'] },
  { id: 'fasta', label: 'FASTA', extensions: ['fa', 'fasta', 'fna', 'faa', 'ffn', 'fsa'] },
  { id: 'fastq', label: 'FASTQ', extensions: ['fq', 'fastq'] },
  { id: 'vcf', label: 'VCF (variants)', extensions: ['vcf'] },
  { id: 'bed', label: 'BED', extensions: ['bed'] },
  { id: 'gff', label: 'GFF / GFF3', extensions: ['gff', 'gff3'] },
  { id: 'gtf', label: 'GTF', extensions: ['gtf'] },
  { id: 'genbank', label: 'GenBank', extensions: ['gb', 'gbk', 'genbank'] },
  { id: 'embl', label: 'EMBL', extensions: ['embl'] },
  { id: 'newick', label: 'Newick (tree)', extensions: ['nwk', 'tree', 'newick'] },
  { id: 'nexus', label: 'NEXUS', extensions: ['nex', 'nxs'] },
  { id: 'phylip', label: 'PHYLIP', extensions: ['phy', 'phylip'] },
  { id: 'clustal', label: 'Clustal (alignment)', extensions: ['aln', 'clustal'] },
  { id: 'maf', label: 'MAF (alignment)', extensions: ['maf'] },
  { id: 'axt', label: 'AXT (alignment)', extensions: ['axt'] },
  { id: 'pdb', label: 'PDB (structure)', extensions: ['pdb', 'ent'] },
  { id: 'tsv', label: 'TSV', extensions: ['tsv', 'tab'] },
  { id: 'gct', label: 'GCT (expression)', extensions: ['gct'] },
  { id: 'gmt', label: 'GMT (gene sets)', extensions: ['gmt'] },
  { id: 'wig', label: 'WIG', extensions: ['wig', 'wiggle'] },
  { id: 'bedgraph', label: 'bedGraph', extensions: ['bedgraph', 'bdg'] },
  { id: 'gaf', label: 'GAF (GO annotation)', extensions: ['gaf'] },
];

const EXT_TO_LANG = new Map<string, CodeLangInfo>();
for (const lang of CODE_LANGUAGES) {
  for (const ext of lang.extensions) {
    if (!EXT_TO_LANG.has(ext)) EXT_TO_LANG.set(ext, lang);
  }
}

export function langById(id: string | null | undefined): CodeLangInfo | null {
  if (!id) return null;
  return CODE_LANGUAGES.find((l) => l.id === id) || null;
}

export function langForExtension(ext: string | null | undefined): CodeLangInfo | null {
  if (!ext) return null;
  return EXT_TO_LANG.get(ext.toLowerCase().replace(/^\.+/, '')) || null;
}

/** True when the extension belongs to a format edited in the Code Editor. */
export function isCodeExtension(ext: string | null | undefined): boolean {
  return langForExtension(ext) !== null;
}

/** Every extension handled by the Code Editor (for open/save dialogs). */
export function allCodeExtensions(): string[] {
  return CODE_LANGUAGES.flatMap((l) => l.extensions);
}

/** Native-dialog filters: one per language plus a catch-all. The filter for
 *  `firstId` is placed first so platforms that auto-append the first
 *  filter's extension default to the chosen format. */
export function codeSaveFilters(firstId?: string): { name: string; extensions: string[] }[] {
  const ordered = firstId
    ? [
        ...CODE_LANGUAGES.filter((l) => l.id === firstId),
        ...CODE_LANGUAGES.filter((l) => l.id !== firstId),
      ]
    : CODE_LANGUAGES;
  return [
    ...ordered.map((l) => ({
      name: `${l.label} (${l.extensions.map((e) => `.${e}`).join(', ')})`,
      extensions: l.extensions,
    })),
    { name: 'All Files', extensions: ['*'] },
  ];
}
