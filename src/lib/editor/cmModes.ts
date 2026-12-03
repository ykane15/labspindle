// =====================================================================
// CodeMirror language modes for the Code Editor.
// Python uses the real parser from @codemirror/lang-python; every other
// format uses a hand-written StreamLanguage tokenizer (zero new deps).
// Imported only by the lazily-loaded CodeEditor chunk.
// =====================================================================

import { LanguageSupport, StreamLanguage } from '@codemirror/language';
import type { StreamParser } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { python } from '@codemirror/lang-python';

type S = { [key: string]: any };

const word = /^[A-Za-z_][\w]*/;
const dqString = /^"(?:[^"\\]|\\.)*"?/;
const sqString = /^'(?:[^'\\]|\\.)*'?/;
const num = /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/;

function keywordParser(spec: {
  lineComments: string[];
  keywords: Set<string>;
  builtins?: Set<string>;
  atoms?: Set<string>;
  caseInsensitive?: boolean;
  variable?: RegExp;
  operators?: RegExp;
  wordToken?: (w: string) => string | null;
}): StreamParser<S> {
  const ci = !!spec.caseInsensitive;
  const norm = (w: string) => (ci ? w.toLowerCase() : w);
  return {
    token(stream) {
      if (stream.eatSpace()) return null;
      for (const c of spec.lineComments) {
        if (stream.match(c as any)) {
          stream.skipToEnd();
          return 'comment';
        }
      }
      if (stream.match(dqString) || stream.match(sqString)) return 'string';
      if (spec.variable && stream.match(spec.variable)) return 'variableName';
      if (stream.match(num)) return 'number';
      if (spec.operators && stream.match(spec.operators)) return 'operator';
      if (stream.match(word)) {
        const w = norm(stream.current());
        if (spec.keywords.has(w)) return 'keyword';
        if (spec.atoms?.has(w)) return 'atom';
        if (spec.builtins?.has(w)) return 'macroName';
        if (spec.wordToken) return spec.wordToken(w);
        return null;
      }
      stream.next();
      return null;
    },
  };
}

// ----------------------------------------------------------- scripts

const shell = keywordParser({
  lineComments: ['#'],
  keywords: new Set('if then else elif fi for while until do done case esac function in select coproc time'.split(' ')),
  builtins: new Set(
    'echo printf cd pwd ls export local readonly declare typeset unset shift return exit source alias unalias set eval exec trap wait read test true false which command builtin let grep sed awk find xargs cut sort uniq head tail wc chmod chown mkdir rmdir rm cp mv touch cat curl wget tar gzip gunzip make conda pip python R Rscript samtools bwa bowtie2 fastqc blastn'.split(' ')
  ),
  variable: /^\$(?:\{[^}]*\}?|[A-Za-z_]\w*|[0-9@#?*!$-])/,
  operators: /^[|&;<>()=+\-*\/%^!~?:.]+/,
});

const rLang = keywordParser({
  lineComments: ['#'],
  keywords: new Set('if else for while repeat function in next break library require return source'.split(' ')),
  atoms: new Set(['TRUE', 'FALSE', 'NULL', 'NA', 'NA_integer_', 'NA_real_', 'NA_character_', 'Inf', 'NaN', 'T', 'F']),
  variable: /^`[^`]*`?/,
  operators: /^(?:<-|->|<<-|->>|::|%[^%\s]*%?|[~^*&|!<>=+\/:?@]+)/,
  wordToken: () => null,
});

const perl = keywordParser({
  lineComments: ['#'],
  keywords: new Set(
    'sub my our local use no package if elsif else unless while until for foreach do last next redo return print say printf open close die warn require BEGIN END given when default'.split(' ')
  ),
  atoms: new Set(['undef']),
  variable: /^[\$@%][#]?(?:\{[^}]*\}?|[\w:]+)/,
  operators: /^(?:=~|!~|<=>|->|=>|&&|\|\||[+\-*\/%.!<>=?:^&|]+)/,
});

const rKeywordsUpper = new Set(
  'SELECT FROM WHERE AND OR NOT NULL INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE ALTER DROP INDEX VIEW AS ORDER BY GROUP HAVING LIMIT OFFSET JOIN INNER LEFT RIGHT FULL OUTER CROSS ON UNION ALL DISTINCT BETWEEN LIKE IN IS EXISTS CASE WHEN THEN ELSE END BEGIN COMMIT ROLLBACK TRANSACTION PRIMARY KEY FOREIGN REFERENCES DEFAULT UNIQUE CHECK CONSTRAINT WITH RECURSIVE EXPLAIN ANALYZE VACUUM GRANT REVOKE'.split(' ')
);
const sqlTypes = new Set(
  'INTEGER INT BIGINT SMALLINT TINYINT SERIAL TEXT VARCHAR CHAR DATE DATETIME TIMESTAMP TIME BOOLEAN BOOL FLOAT DOUBLE DECIMAL NUMERIC REAL JSON JSONB BLOB BYTEA UUID'.split(' ')
);
const sql: StreamParser<S> = {
  startState: () => ({ inComment: false }),
  token(stream, state) {
    if (state.inComment) {
      if (stream.match(/^.*?\*\//)) state.inComment = false;
      else stream.skipToEnd();
      return 'comment';
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/^--/)) {
      stream.skipToEnd();
      return 'comment';
    }
    if (stream.match(/^\/\*/)) {
      state.inComment = true;
      return 'comment';
    }
    if (stream.match(sqString)) return 'string';
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/) || stream.match(/^`[^`]*`?/)) return 'variableName';
    if (stream.match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/)) return 'number';
    if (stream.match(/^[A-Za-z_]\w*/)) {
      const w = stream.current().toUpperCase();
      if (rKeywordsUpper.has(w)) return 'keyword';
      if (sqlTypes.has(w)) return 'typeName';
      return null;
    }
    if (stream.match(/^[<>=!+\-*\/%(),.;]+/)) return 'operator';
    stream.next();
    return null;
  },
};

const latex: StreamParser<S> = {
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match(/^%.*/)) return 'comment';
    if (stream.match(/^\\(?:begin|end)\s*\{[^}]*\}?/)) return 'keyword';
    if (stream.match(/^\\[a-zA-Z@]+\*?/)) return 'macroName';
    if (stream.match(/^\\[^a-zA-Z]/)) return 'escape';
    if (stream.match(/^\$+/)) return 'operator';
    if (stream.match(/^[{}[\]]/)) return 'punctuation';
    if (stream.match(num)) return 'number';
    if (stream.match(/^~+/)) return 'operator';
    stream.next();
    return null;
  },
};

const json: StreamParser<S> = {
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match(/^"(?:[^"\\]|\\.)*"(?=\s*:)/)) return 'propertyName';
    if (stream.match(dqString)) return 'string';
    if (stream.match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/)) return 'number';
    if (stream.match(/^(?:true|false|null)\b/)) return 'atom';
    if (stream.match(/^[{}[\],:]/)) return 'punctuation';
    stream.next();
    return 'invalid';
  },
};

const xml: StreamParser<S> = {
  startState: () => ({ inTag: false, inComment: false }),
  token(stream, state) {
    if (state.inComment) {
      if (stream.match(/^.*?(?:-->|$)/)) state.inComment = false;
      else stream.skipToEnd();
      return 'comment';
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/^<!--/)) {
      state.inComment = true;
      return 'comment';
    }
    if (stream.match(/^<\?[\s\S]*?(?:\?>|$)/) || stream.match(/^<![^>]*>?/)) return 'meta';
    if (stream.match(/^<\/?[A-Za-z_][\w:.-]*/)) {
      state.inTag = true;
      return 'tagName';
    }
    if (state.inTag) {
      if (stream.match(/^\/?>/)) {
        state.inTag = false;
        return 'punctuation';
      }
      if (stream.match(dqString) || stream.match(sqString)) return 'string';
      if (stream.match(/^[A-Za-z_][\w:.-]*(?=\s*=)/)) return 'attributeName';
      stream.next();
      return null;
    }
    // Text content — consume up to the next tag.
    if (stream.match(/^[^<]+/)) return null;
    stream.next();
    return null;
  },
};

const ini: StreamParser<S> = {
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.sol() && stream.match(/^[;#].*/)) return 'comment';
    if (stream.match(/^\[[^\]]*\]?/)) return 'header';
    if (stream.match(/^[\w .\-\/]+(?=\s*[=:])/, true)) return 'propertyName';
    if (stream.match(dqString) || stream.match(sqString)) return 'string';
    if (stream.match(num)) return 'number';
    if (stream.match(/^(?:true|false|yes|no|on|off)\b/i)) return 'atom';
    stream.next();
    return null;
  },
};

const batch = keywordParser({
  lineComments: ['::'],
  caseInsensitive: true,
  keywords: new Set(
    'if else exist not goto call for in do echo off on cd dir copy move del erase rename ren type pause cls exit setlocal endlocal shift md rd start ver vol path prompt set errorlevel defined equ neq lss leq gtr geq'.split(' ')
  ),
  variable: /^%(?:\d|\*|[A-Za-z_]\w*%?|~[^%]*%?)/,
  operators: /^[|&<>^=+\-]+/,
  wordToken: (w) => (w === 'rem' ? 'comment' : null),
});
// REM comments consume the whole line.
const batchFixed: StreamParser<S> = {
  token(stream, state) {
    if (stream.sol() && stream.match(/^\s*rem\b/i)) {
      stream.skipToEnd();
      return 'comment';
    }
    return (batch as any).token(stream, state);
  },
};

const powershell = keywordParser({
  lineComments: ['#'],
  caseInsensitive: true,
  keywords: new Set(
    'function if else elseif foreach for while do switch param return try catch finally throw begin process end class enum using in trap break continue'.split(' ')
  ),
  variable: /^\$(?:\{[^}]*\}?|[\w:]+)/,
  operators: /^-(?:eq|ne|gt|ge|lt|le|like|notlike|match|notmatch|in|notin|contains|notcontains|and|or|not|xor|is|as)\b|^[|&;<>()=+\-*\/%!~]+/i,
  wordToken: (w) => (/^[a-z]+-[a-z]+$/.test(w) ? 'macroName' : null),
});

// ------------------------------------------------------------- bio

const fasta: StreamParser<S> = {
  token(stream) {
    if (stream.sol() && stream.match(/^>.*/)) return 'header';
    if (stream.eatSpace()) return null;
    if (stream.match(/^[ACGTUNacgtun]+/)) return 'atom';
    if (stream.match(/^\d+/)) return 'number';
    if (stream.match(/^[-*.]/)) return 'punctuation';
    if (stream.match(/^[A-Za-z]+/)) return null;
    stream.next();
    return null;
  },
};

const fastq: StreamParser<S> = {
  startState: () => ({ line: 0, started: false }),
  token(stream, state) {
    if (stream.sol()) {
      if (state.started) state.line++;
      state.started = true;
      const mod = state.line % 4;
      if (mod === 0 && stream.match(/^@.*/)) return 'header';
      if (mod === 2 && stream.match(/^\+.*/)) return 'operator';
      if (mod === 3) {
        stream.skipToEnd();
        return 'string';
      }
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/^[ACGTUNacgtun]+/)) return 'atom';
    if (stream.match(/^[-*.]/)) return 'punctuation';
    if (stream.match(/^[A-Za-z]+/)) return null;
    stream.next();
    return null;
  },
};

function columnar(opts: {
  comments: string[];
  featureCol?: number;
  headerRe?: RegExp;
}): StreamParser<S> {
  return {
    startState: () => ({ col: 0 }),
    token(stream, state) {
      if (stream.sol()) {
        state.col = 0;
        for (const c of opts.comments) {
          if (stream.match(c as any)) {
            stream.skipToEnd();
            return 'comment';
          }
        }
        if (opts.headerRe && stream.match(opts.headerRe)) {
          stream.skipToEnd();
          return 'meta';
        }
      }
      if (stream.eatSpace()) return null;
      if (stream.match(/^\t+/)) {
        state.col += (stream.current().match(/\t/g) || []).length;
        return 'punctuation';
      }
      if (stream.match(num)) return 'number';
      if (stream.match(/^[-+]?\d*\.?\d+(?:[eE][+-]?\d+)?/)) return 'number';
      if (stream.match(/^[A-Za-z_][\w:.\-]*/)) {
        if (state.col === 0) return 'namespace';
        if (opts.featureCol !== undefined && state.col === opts.featureCol) return 'keyword';
        // GFF/GTF attribute keys
        if (stream.match(/^=[^;\t]*/, false)) return 'propertyName';
        return null;
      }
      if (stream.match(/^[=;]/)) return 'operator';
      stream.next();
      return null;
    },
  };
}

const vcf = columnar({ comments: ['##', '#'] });
const bed = columnar({ comments: ['#', 'track', 'browser'] });
const gff = columnar({ comments: ['#', '##'], featureCol: 2 });
const gtf = columnar({ comments: ['#'], featureCol: 2 });
const tsv = columnar({ comments: ['#'] });
const gct = columnar({ comments: ['#'] });
const gmt = columnar({ comments: ['#'] });
const gaf = columnar({ comments: ['!'] });

const wig: StreamParser<S> = {
  token(stream) {
    if (stream.sol() && stream.match(/^(?:track|browser|fixedStep|variableStep)\b/)) return 'keyword';
    if (stream.eatSpace()) return null;
    if (stream.match(/^[A-Za-z_][\w]*(?==)/)) return 'propertyName';
    if (stream.match(/^=/)) return 'operator';
    if (stream.match(dqString)) return 'string';
    if (stream.match(/^[\w.]+/)) {
      const t = stream.current();
      return /^-?\d/.test(t) ? 'number' : null;
    }
    stream.next();
    return null;
  },
};

const genbank: StreamParser<S> = {
  token(stream) {
    if (stream.sol()) {
      if (stream.match(/^\/\//)) return 'operator';
      if (stream.match(/^[A-Z][A-Z0-9]{1,11}(?=\s)/)) return 'keyword';
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/^\/[A-Za-z_]+/)) return 'propertyName';
    if (stream.match(dqString)) return 'string';
    if (stream.match(/^(?:complement|join|order|group|one-of)\b/)) return 'macroName';
    if (stream.match(/^\d+(?:\.\d+)?/)) return 'number';
    if (stream.match(/^[a-z]+/)) return 'atom';
    if (stream.match(/^[A-Za-z]+/)) return null;
    if (stream.match(/^[.,()<>\/=]+/)) return 'punctuation';
    stream.next();
    return null;
  },
};

const embl: StreamParser<S> = {
  token(stream) {
    if (stream.sol()) {
      if (stream.match(/^\/\//)) return 'operator';
      if (stream.match(/^XX\b/)) return 'punctuation';
      if (stream.match(/^[A-Z]{2}(?=\s)/)) return 'keyword';
      if (stream.match(/^FT\s+[A-Za-z_]+/)) return 'macroName';
    }
    if (stream.eatSpace()) return null;
    if (stream.match(dqString)) return 'string';
    if (stream.match(/^\d+(?:\.\d+)?/)) return 'number';
    if (stream.match(/^[a-z]+/)) return 'atom';
    if (stream.match(/^[A-Za-z_]+/)) return null;
    if (stream.match(/^[.,()<>\/=;:-]+/)) return 'punctuation';
    stream.next();
    return null;
  },
};

const newick: StreamParser<S> = {
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match(/^\[[^\]]*\]?/)) return 'comment';
    if (stream.match(/^\d*\.?\d+(?:[eE][+-]?\d+)?/)) return 'number';
    if (stream.match(sqString)) return 'string';
    if (stream.match(/^[();,]/)) return 'punctuation';
    if (stream.match(/^[:]/)) return 'operator';
    if (stream.match(/^[^\s();:,\[\]]+/)) return 'labelName';
    stream.next();
    return null;
  },
};

const nexus = keywordParser({
  lineComments: [],
  caseInsensitive: true,
  keywords: new Set(
    'begin end taxa taxlabels trees tree utree characters data assumptions sets translate renumber dimensions format matrix equate statetype gap missing matchchar interleaved ntax nchar nstates title type weights options'.split(' ')
  ),
  wordToken: (w) => (w === '#nexus' ? 'header' : null),
});
const nexusFull: StreamParser<S> = {
  startState: () => ({ inComment: false }),
  token(stream, state) {
    if (state.inComment) {
      if (stream.match(/^.*?(?:\]|$)/)) state.inComment = false;
      else stream.skipToEnd();
      return 'comment';
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/^\[/)) {
      state.inComment = true;
      return 'comment';
    }
    if (stream.sol() && stream.match(/^#NEXUS\b/i)) return 'header';
    if (stream.match(/^[();]/)) return 'punctuation';
    return (nexus as any).token(stream, state);
  },
};

const phylip: StreamParser<S> = {
  startState: () => ({ line: 0, atLineStart: true }),
  token(stream, state) {
    if (stream.sol()) {
      state.atLineStart = true;
      if (state.line === 0 && stream.match(/^\s*\d+\s+\d+\s*$/)) {
        state.line++;
        return 'number';
      }
      if (state.line === 0) state.line++;
      if (state.atLineStart) {
        state.atLineStart = false;
        if (stream.match(/^\s*\S+(?:\s{2,}|\s(?=\S))/)) return 'labelName';
      }
    }
    if (stream.eatSpace()) return null;
    if (stream.match(num)) return 'number';
    if (stream.match(/^[A-Za-z.\-?*]+/)) return 'atom';
    stream.next();
    return null;
  },
};

const clustal: StreamParser<S> = {
  token(stream) {
    if (stream.sol()) {
      if (stream.match(/^(?:CLUSTAL|MUSCLE|PROBCONS|MAFFT).*/)) return 'header';
      // Consensus line: only * : . and spaces
      const rest = stream.string.slice(stream.start);
      if (/^[ *:.]+$/.test(rest) && /[*:.]/.test(rest)) {
        stream.skipToEnd();
        return 'operator';
      }
      if (stream.match(/^\S+/)) return 'labelName';
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/^\d+/)) return 'number';
    if (stream.match(/^[A-Za-z*:.]+/)) return 'atom';
    if (stream.match(/^-+/)) return 'punctuation';
    stream.next();
    return null;
  },
};

const maf: StreamParser<S> = {
  token(stream) {
    if (stream.sol()) {
      if (stream.match(/^##.*/)) return 'comment';
      if (stream.match(/^[asiqe](?=\s)/)) return 'keyword';
    }
    if (stream.eatSpace()) return null;
    if (stream.match(num)) return 'number';
    if (stream.match(/^[A-Za-z.\-+=]+/)) {
      const t = stream.current();
      return /^[acgtnACGTN.\-]+$/.test(t) ? 'atom' : null;
    }
    stream.next();
    return null;
  },
};

const axt: StreamParser<S> = {
  startState: () => ({ line: 0 }),
  token(stream, state) {
    if (stream.sol()) {
      if (state.line === 0 || stream.match(/^\d+\s+\d+\s+\d+\s+\d+\s+[+-]\s+\d+\s*$/)) {
        state.line++;
        stream.skipToEnd();
        return 'number';
      }
      if (stream.match(/^\S+/)) return 'labelName';
    }
    if (stream.eatSpace()) return null;
    if (stream.match(num)) return 'number';
    if (stream.match(/^[A-Za-z.\-]+/)) return 'atom';
    stream.next();
    return null;
  },
};

const PDB_RECORDS = new Set(
  'HEADER OBSLTE TITLE COMPND SOURCE KEYWDS EXPDTA AUTHOR REVDAT SPRSDE JRNL REMARK DBREF DBREF1 DBREF2 SEQADV MODRES HET HETNAM HETSYN FORMUL HETATM HELIX SHEET SSBOND LINK HYDBND SLTBRG CAVEAT ATOM TER ANISOU SIGUIJ SIGATM MODEL ENDMDL CRYST1 ORIGX1 ORIGX2 ORIGX3 SCALE1 SCALE2 SCALE3 MTRIX1 MTRIX2 MTRIX3 CONECT END SEQRES'.split(' ')
);
const pdb: StreamParser<S> = {
  token(stream) {
    if (stream.sol()) {
      const m = stream.match(/^[A-Z0-9]{3,6}(?=\s)/);
      if (m && PDB_RECORDS.has(stream.current().trim())) return 'keyword';
    }
    if (stream.eatSpace()) return null;
    if (stream.match(dqString)) return 'string';
    if (stream.match(/^-?\d+(?:\.\d+)?/)) return 'number';
    if (stream.match(/^[A-Z][a-z]?\b/)) return 'atom';
    if (stream.match(/^[A-Za-z]+/)) return null;
    stream.next();
    return null;
  },
};

// ------------------------------------------------------------- export

const STREAM_MODES: Record<string, StreamParser<S>> = {
  bash: shell,
  r: rLang,
  perl,
  sql,
  latex,
  json,
  xml,
  ini,
  batch: batchFixed,
  powershell,
  fasta,
  fastq,
  vcf,
  bed,
  gff,
  gtf,
  tsv,
  gct,
  gmt,
  gaf,
  wig,
  bedgraph: wig,
  genbank,
  embl,
  newick,
  nexus: nexusFull,
  phylip,
  clustal,
  maf,
  axt,
  pdb,
};

/** CodeMirror extension for a language id from codeFormats.ts. */
export function languageExtension(id: string): Extension {
  if (id === 'python') return python();
  if (id === 'plaintext') return [];
  const parser = STREAM_MODES[id];
  if (!parser) return [];
  return new LanguageSupport(StreamLanguage.define(parser));
}
