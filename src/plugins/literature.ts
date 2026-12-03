// =====================================================================
// Literature Metadata Fetcher — reliable abstract resolution
// =====================================================================

export interface LiteratureMeta {
  doi: string;
  title: string;
  authors: string;
  journal: string;
  year: string;
  abstract: string;
}

function stripJatsXml(xml: string): string {
  if (!xml) return '';
  let text = xml;
  text = text.replace(/<[\w:]+[^>]*>/g, ' ');
  text = text.replace(/<\/[\w:]+[^>]*>/g, ' ');
  text = text.replace(/&lt;/g, '<');
  text = text.replace(/&gt;/g, '>');
  text = text.replace(/&amp;/g, '&');
  text = text.replace(/&quot;/g, '"');
  text = text.replace(/&apos;/g, "'");
  text = text.replace(/&#x[0-9a-fA-F]+;/g, (m) => {
    try { return String.fromCharCode(parseInt(m.slice(3, -1), 16)); } catch { return m; }
  });
  text = text.replace(/&#\d+;/g, (m) => {
    try { return String.fromCharCode(parseInt(m.slice(2, -1), 10)); } catch { return m; }
  });
  text = text.replace(/&\w+;/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

function parseAuthorName(name: string): { family: string; given: string; norm: string } {
  const norm = name.toLowerCase().replace(/[.\-']/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = norm.split(' ').filter(Boolean);
  const family = parts[parts.length - 1] || '';
  const given = parts.slice(0, -1).join(' ');
  return { family, given, norm };
}

/**
 * Remove duplicate authors. Besides exact matches, this catches the same
 * person listed with different name granularity (e.g. "J Smith" vs
 * "John Smith" vs "John A Smith"), which is common in CrossRef records for
 * large collaborations. When duplicates are found, the most complete
 * (longest) rendering is kept. Distinct people who merely share a surname
 * and initial are NOT merged unless one given name is a prefix of the other.
 */
function dedupeAuthors(authorsStr: string): string {
  if (!authorsStr) return '';
  const authors = authorsStr.split(',').map(a => a.trim()).filter(Boolean);
  const unique: string[] = [];
  for (const a of authors) {
    const pa = parseAuthorName(a);
    let dupIdx = -1;
    for (let i = 0; i < unique.length; i++) {
      const pu = parseAuthorName(unique[i]);
      if (pa.norm === pu.norm) { dupIdx = i; break; }
      if (pa.family && pa.family === pu.family && pa.given && pu.given) {
        const sameInitial = pa.given[0] === pu.given[0];
        const prefixOverlap = pa.given.startsWith(pu.given) || pu.given.startsWith(pa.given);
        if (sameInitial && prefixOverlap) { dupIdx = i; break; }
      }
    }
    if (dupIdx === -1) {
      unique.push(a);
    } else if (a.length > unique[dupIdx].length) {
      unique[dupIdx] = a; // keep the more complete variant
    }
  }
  return unique.join(', ');
}

async function fetchCrossRef(doi: string): Promise<Partial<LiteratureMeta>> {
  const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`);
  if (!res.ok) throw new Error('CrossRef not found');
  const data = await res.json();
  const work = data.message;
  const rawAuthors = work.author
    ?.map((a: any) => `${a.given || ''} ${a.family || ''}`.trim())
    .filter(Boolean)
    .join(', ') || '';
  const authors = dedupeAuthors(rawAuthors);
  let abstract = stripJatsXml(work.abstract || '');

  return {
    doi,
    title: work.title?.[0] || '',
    authors,
    journal: work['container-title']?.[0] || work.publisher || '',
    year: String(work.published?.['date-parts']?.[0]?.[0] || ''),
    abstract,
  };
}

async function fetchSemanticScholarAbstract(doi: string): Promise<string> {
  const res = await fetch(`https://api.semanticscholar.org/graph/v1/paper/DOI:${encodeURIComponent(doi)}?fields=abstract`);
  if (!res.ok) throw new Error('S2 not found');
  const data = await res.json();
  return data.abstract || '';
}

async function fetchOpenAlexAbstract(doi: string): Promise<string> {
  try {
    const res = await fetch(`https://api.openalex.org/works/doi:${encodeURIComponent(doi)}`);
    if (!res.ok) return '';
    const data = await res.json();
    const inv = data.abstract_inverted_index;
    if (inv && typeof inv === 'object') {
      let maxPos = 0;
      for (const positions of Object.values(inv) as number[][]) {
        for (const p of positions) if (p > maxPos) maxPos = p;
      }
      const words: string[] = new Array(maxPos + 1);
      for (const [word, positions] of Object.entries(inv)) {
        for (const p of positions as number[]) {
          words[p] = word;
        }
      }
      // Holes in the inverted index (rare) become empty slots; collapse them
      // and strip any orphaned leading punctuation they leave behind.
      return words.map((w) => w || '').join(' ')
        .replace(/\s+/g, ' ')
        .replace(/^\s*[.,;:]\s*/, '')
        .trim();
    }
    return '';
  } catch {
    return '';
  }
}

export async function fetchLiteratureMeta(doi: string): Promise<LiteratureMeta> {
  const cleanDoi = doi.trim();

  // 1. CrossRef for metadata (title, authors, journal, year — reliable)
  const cr = await fetchCrossRef(cleanDoi);
  if (!cr.title) {
    throw new Error('DOI not found on CrossRef');
  }

  // 2. Abstract: try Semantic Scholar FIRST (best quality, clean text)
  let abstract = '';
  try {
    const s2Abstract = await fetchSemanticScholarAbstract(cleanDoi);
    if (s2Abstract && s2Abstract.length > 30) {
      abstract = s2Abstract;
    }
  } catch {
    // S2 failed
  }

  // 3. If S2 has no abstract, try OpenAlex
  if (!abstract || abstract.length < 30) {
    try {
      const oaAbstract = await fetchOpenAlexAbstract(cleanDoi);
      if (oaAbstract && oaAbstract.length > 30) {
        abstract = oaAbstract;
      }
    } catch {
      // OpenAlex failed
    }
  }

  // 4. Last resort: CrossRef abstract (often JATS XML, may contain intro text)
  if (!abstract || abstract.length < 30) {
    const crAbstract = cr.abstract || '';
    if (crAbstract.length > 30) {
      abstract = crAbstract;
    }
  }

  return {
    doi: cleanDoi,
    title: cr.title || '',
    authors: cr.authors || '',
    journal: cr.journal || '',
    year: cr.year || '',
    abstract,
  };
}
