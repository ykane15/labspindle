// =====================================================================
// PDF Download — multi-source OA discovery + reliable browser opening
// Tested APIs: Unpaywall, Europe PMC, CrossRef DOI resolver
// Publisher PDFs tested: PLOS (works), arXiv (works), Nature (auth required)
// =====================================================================

import { isTauri, openExternal } from '@/lib/tauri';

export interface PdfResult {
  found: boolean;
  url?: string;
  isDirectPdf?: boolean;
  title?: string;
  source?: string;
}

/** Build publisher-specific PDF URLs from DOI prefix. These are heuristics
 *  based on how each publisher structures their PDF URLs. */
function guessPublisherPdfUrl(doi: string): string | null {
  const lower = doi.toLowerCase();

  // arXiv
  const arxivMatch = doi.match(/10\.48550\/arxiv\.(\d+\.\d+)/) || doi.match(/arxiv\.(\d+\.\d+)/);
  if (arxivMatch) return `https://arxiv.org/pdf/${arxivMatch[1]}.pdf`;

  // bioRxiv / medRxiv
  const biorxivMatch = doi.match(/10\.1101\/(\d+)/);
  if (biorxivMatch) return `https://www.biorxiv.org/content/10.1101/${biorxivMatch[1]}.full.pdf`;

  // PLOS — tested: returns 200 + Content-Disposition: attachment PDF
  if (lower.startsWith('10.1371/')) {
    return `https://journals.plos.org/plosone/article/file?id=${encodeURIComponent(doi)}&type=printable`;
  }

  // Wiley OA
  if (lower.startsWith('10.1002/')) {
    return `https://onlinelibrary.wiley.com/doi/pdf/${encodeURIComponent(doi)}`;
  }

  // Springer Open Choice (10.1007 serves real PDFs for OA).
  // NOTE: Nature (10.1038) is deliberately NOT guessed — a fabricated
  // /articles/<id>.pdf URL 403s on paywalled papers. Unpaywall/Europe PMC
  // below decide whether an OA PDF exists; otherwise the user lands on the
  // publisher page via the DOI resolver.
  if (lower.startsWith('10.1007/')) {
    return `https://link.springer.com/content/pdf/${encodeURIComponent(doi)}.pdf`;
  }

  // Frontiers
  if (lower.startsWith('10.3389/')) {
    return `https://www.frontiersin.org/articles/${encodeURIComponent(doi)}/pdf`;
  }

  // MDPI
  if (lower.startsWith('10.3390/')) {
    const suffix = doi.split('/').slice(1).join('/');
    return `https://www.mdpi.com/${suffix}/pdf`;
  }

  // PeerJ
  if (lower.startsWith('10.7717/')) {
    return `https://peerj.com/articles/${doi.split('/').pop()}.pdf`;
  }

  // eLife
  if (lower.startsWith('10.7554/')) {
    return `https://elifesciences.org/articles/${doi.split('/').pop()}.pdf`;
  }

  return null;
}

async function fetchEuropePMC(doi: string): Promise<PdfResult> {
  try {
    const res = await fetch(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:${encodeURIComponent(doi)}&format=json`);
    if (!res.ok) return { found: false };
    const data = await res.json();
    const result = data.resultList?.result?.[0];
    if (!result) return { found: false };
    const pmcid = result.pmcid;
    if (pmcid) {
      return {
        found: true,
        url: `https://www.ncbi.nlm.nih.gov/pmc/articles/${pmcid}/pdf/`,
        isDirectPdf: true,
        source: 'Europe PMC',
      };
    }
    return { found: false };
  } catch {
    return { found: false };
  }
}

export async function findOpenAccessPdf(doi: string): Promise<PdfResult> {
  const cleanDoi = doi.trim();

  // 1. Publisher-specific PDF URL from DOI prefix (fast, no API call)
  const publisherPdf = guessPublisherPdfUrl(cleanDoi);
  if (publisherPdf) {
    return { found: true, url: publisherPdf, isDirectPdf: true, source: 'Publisher Direct' };
  }

  // 2. Unpaywall API — repository PDFs (e.g. institutional repositories)
  try {
    const res = await fetch(`https://api.unpaywall.org/v2/${encodeURIComponent(cleanDoi)}?email=labspindle@local`);
    if (res.ok) {
      const data = await res.json();
      // Best OA location with direct PDF
      const loc = data.best_oa_location;
      if (loc?.url_for_pdf) {
        return {
          found: true,
          url: loc.url_for_pdf,
          isDirectPdf: true,
          title: data.title,
          source: 'Unpaywall',
        };
      }
      // Try all OA locations for any direct PDF
      const allLocs = data.oa_locations || [];
      for (const l of allLocs) {
        if (l.url_for_pdf) {
          return {
            found: true,
            url: l.url_for_pdf,
            isDirectPdf: true,
            title: data.title,
            source: 'Unpaywall (alt)',
          };
        }
      }
      // If no PDF but has landing page, return that
      if (loc?.url) {
        return { found: true, url: loc.url, isDirectPdf: false, title: data.title, source: 'Unpaywall (landing)' };
      }
    }
  } catch {
    // Unpaywall failed
  }

  // 3. Europe PMC fallback (for life sciences)
  const epmc = await fetchEuropePMC(cleanDoi);
  if (epmc.found) return epmc;

  // 4. Last resort: DOI resolver landing page
  return {
    found: true,
    url: `https://doi.org/${encodeURIComponent(cleanDoi)}`,
    isDirectPdf: false,
    source: 'DOI Resolver',
  };
}

/**
 * Open a PDF in the browser reliably.
 * - Inside the Tauri desktop app: resolve the best URL (direct OA PDF if
 *   available, otherwise the publisher landing page) and open it in the
 *   SYSTEM browser via the shell plugin. `window.open` is unreliable in a
 *   Tauri WebView, so we avoid it entirely here.
 * - In a regular browser: open a blank tab IMMEDIATELY (synchronously, while
 *   the user gesture is active), then navigate it to the PDF URL once found.
 */
export function openPdfInBrowser(doi: string, title: string, lang: 'en' | 'zh') {
  const cleanDoi = doi.trim();

  if (isTauri()) {
    findOpenAccessPdf(cleanDoi)
      .then((result) => {
        const url = result.found && result.url
          ? result.url
          : `https://doi.org/${encodeURIComponent(cleanDoi)}`;
        return openExternal(url);
      })
      .catch(() => openExternal(`https://doi.org/${encodeURIComponent(cleanDoi)}`));
    return;
  }

  const win = window.open('about:blank', '_blank');
  if (!win) {
    alert(lang === 'zh' ? '弹窗被阻止，请允许本网站打开新窗口。' : 'Popup blocked. Please allow this site to open new windows.');
    return;
  }

  const t = {
    loading: lang === 'zh' ? '正在查找 PDF...' : 'Looking for PDF...',
    opening: lang === 'zh' ? '正在打开...' : 'Opening...',
    noDirect: lang === 'zh' ? '无法直接下载 PDF' : 'Cannot download PDF directly',
    noOa: lang === 'zh' ? '请前往出版社页面下载全文。' : 'Please visit the publisher page to download the full text.',
    goPublisher: lang === 'zh' ? '前往出版社页面' : 'Go to Publisher Page',
    goPubmed: lang === 'zh' ? '前往 PubMed' : 'Go to PubMed',
  };

  win.document.write(`
    <html><head><title>${title.replace(/</g, '&lt;')}</title>
    <style>
      body { font-family: system-ui, sans-serif; display:flex; align-items:center; justify-content:center; height:100vh; margin:0; background:#f8fafc; color:#334155; }
      .box { text-align:center; max-width:420px; padding:20px; }
      .spinner { width:32px; height:32px; border:3px solid #e2e8f0; border-top-color:#0284c7; border-radius:50%; animation:spin 1s linear infinite; margin:0 auto 16px; }
      @keyframes spin { to{transform:rotate(360deg)} }
      .btn { display:inline-block; padding:10px 20px; background:#0284c7; color:#fff; text-decoration:none; border-radius:8px; margin:6px; }
      .note { color:#64748b; font-size:13px; margin-top:12px; }
    </style></head>
    <body>
      <div class="box">
        <div class="spinner"></div>
        <p>${t.loading}</p>
      </div>
    </body></html>
  `);
  win.document.close();

  findOpenAccessPdf(doi).then((result) => {
    if (result.found && result.url) {
      if (result.isDirectPdf) {
        win.location.href = result.url;
      } else {
        win.document.body.innerHTML = `
          <div style="text-align:center;padding:60px 20px;font-family:system-ui,sans-serif;color:#334155;">
            <p style="font-size:18px;font-weight:600;margin-bottom:8px;">${t.noDirect}</p>
            <p style="color:#64748b;margin-bottom:20px;">${t.noOa}</p>
            <div>
              <a href="${result.url}" target="_self" class="btn">${t.goPublisher}</a>
              <a href="https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(doi)}" target="_self" class="btn" style="background:#64748b;">${t.goPubmed}</a>
            </div>
            <p class="note">Source: ${result.source || 'Unknown'}</p>
          </div>
        `;
      }
    }
  }).catch(() => {
    win.document.body.innerHTML = `
      <div style="text-align:center;padding:60px 20px;font-family:system-ui,sans-serif;color:#334155;">
        <p style="font-size:18px;font-weight:600;">${lang === 'zh' ? '查找失败' : 'Lookup failed'}</p>
        <a href="https://doi.org/${encodeURIComponent(doi)}" target="_self" class="btn">${t.goPublisher}</a>
      </div>
    `;
  });
}

/**
 * Try to download the PDF as a file.
 * Strategy:
 * 1. Try fetch() normally (works for CORS-friendly hosts like arXiv, PLOS)
 * 2. If CORS blocks, try Tauri shell open() to let the system browser handle it
 * 3. Returns true if we triggered a download/open action
 */
export async function downloadPdf(doi: string, title: string, _lang: 'en' | 'zh'): Promise<boolean> {
  try {
    const result = await findOpenAccessPdf(doi);
    if (!result.found || !result.url) {
      return false;
    }

    const filename = `${title.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 60) || 'paper'}.pdf`;

    // For direct PDFs, try fetch first (best for arXiv, Europe PMC, PLOS)
    if (result.isDirectPdf) {
      try {
        const res = await fetch(result.url, { method: 'GET', mode: 'no-cors' });
        // With no-cors we can't read the response, but if it doesn't throw, try blob
        const blob = await res.blob();
        if (blob.size > 1000) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          return true;
        }
      } catch {
        // CORS blocked or empty response — fall through
      }

      // Try Tauri shell open (bypasses CORS, opens in system browser which handles download)
      try {
        const { open } = await import('@tauri-apps/plugin-shell');
        await open(result.url);
        return true;
      } catch {
        // Not in Tauri or shell failed — fall through to link method
      }

      // Fallback: let browser handle the PDF URL natively
      const a = document.createElement('a');
      a.href = result.url;
      a.target = '_blank';
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return true;
    }

    // Not a direct PDF — open publisher page
    return false;
  } catch {
    return false;
  }
}
