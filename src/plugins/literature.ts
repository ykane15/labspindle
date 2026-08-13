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
  // Remove JATS namespaced tags like <jats:p>, <jats:sec>, <jats:title>
  text = text.replace(/<[\w:]+[^>]*>/g, ' ');
  text = text.replace(/<\/[\w:]+[^>]*>/g, ' ');
  // Decode common HTML/XML entities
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

function dedupeAuthors(authorsStr: string): string {
  if (!authorsStr) return '';
  const authors = authorsStr.split(',').map(a => a.trim()).filter(Boolean);
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const a of authors) {
    const key = a.toLowerCase().replace(/\s+/g, ' ');
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(a);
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

  // CrossRef abstract is often JATS XML; try to clean it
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
    // OpenAlex stores abstract as inverted index: {word: [positions]}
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
      return words.join(' ').replace(/\s+/g, ' ').trim();
    }
    return '';
  } catch {
    return '';
  }
}

export async function fetchLiteratureMeta(doi: string): Promise<LiteratureMeta> {
  const cleanDoi = doi.trim();

  // 1. CrossRef for all metadata (reliable)
  const cr = await fetchCrossRef(cleanDoi);
  if (!cr.title) {
    throw new Error('DOI not found on CrossRef');
  }

  // 2. If CrossRef has no abstract, try Semantic Scholar
  let abstract = cr.abstract || '';
  if (!abstract || abstract.length < 30) {
    try {
      const s2Abstract = await fetchSemanticScholarAbstract(cleanDoi);
      if (s2Abstract && s2Abstract.length > abstract.length) {
        abstract = s2Abstract;
      }
    } catch {
      // S2 failed
    }
  }

  // 3. If still no abstract, try OpenAlex as final fallback
  if (!abstract || abstract.length < 30) {
    try {
      const oaAbstract = await fetchOpenAlexAbstract(cleanDoi);
      if (oaAbstract && oaAbstract.length > (abstract?.length || 0)) {
        abstract = oaAbstract;
      }
    } catch {
      // OpenAlex failed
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
