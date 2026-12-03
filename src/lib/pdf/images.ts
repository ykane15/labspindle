// =====================================================================
// PDF figure/image retrieval (pdfjs) — embedded raster extraction and
// high-DPI page rendering for region snapshots. All local, all canvas.
// =====================================================================

import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedFigure {
  sourceIdx: number;
  /** 1-based page number. */
  page: number;
  /** Per-page figure counter. */
  num: number;
  width: number;
  height: number;
  /** PNG data URL at native resolution. */
  dataUrl: string;
}

/** Max stored dimension — keeps memory sane on huge scans; plenty for slides. */
const MAX_DIM = 4096;

/** Convert a pdfjs decoded image to a PNG data URL.
 *  Browser builds deliver { bitmap: ImageBitmap }; legacy/other builds deliver
 *  raw { data, kind } pixels — handle both. */
function imageToDataUrl(img: any): string | null {
  try {
    const w = img?.width | 0;
    const h = img?.height | 0;
    if (!w || !h) return null;
    const full = document.createElement('canvas');
    full.width = w;
    full.height = h;
    const ctx = full.getContext('2d');
    if (!ctx) return null;

    const bmp: ImageBitmap | null =
      img.bitmap && typeof ImageBitmap !== 'undefined' && img.bitmap instanceof ImageBitmap
        ? img.bitmap
        : (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap ? img : null);

    if (bmp) {
      ctx.drawImage(bmp, 0, 0);
    } else if (img.data) {
      const src: Uint8Array = img.data;
      const out = ctx.createImageData(w, h);
      const dst = out.data;
      const kind = img.kind; // 1 = GRAYSCALE_1BPP, 2 = RGB_24BPP, 3 = RGBA_32BPP
      if (kind === 3 || src.length >= w * h * 4) {
        dst.set(src.subarray(0, w * h * 4));
      } else if (kind === 2 || src.length >= w * h * 3) {
        for (let i = 0, j = 0; j < w * h * 4; i += 3, j += 4) {
          dst[j] = src[i];
          dst[j + 1] = src[i + 1];
          dst[j + 2] = src[i + 2];
          dst[j + 3] = 255;
        }
      } else if (kind === 1) {
        const stride = Math.ceil(w / 8);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const byte = src[y * stride + (x >> 3)] || 0;
            const v = ((byte >> (7 - (x & 7))) & 1) ? 255 : 0;
            const j = (y * w + x) * 4;
            dst[j] = dst[j + 1] = dst[j + 2] = v;
            dst[j + 3] = 255;
          }
        }
      } else {
        return null;
      }
      ctx.putImageData(out, 0, 0);
    } else {
      return null;
    }

    // Downscale only if enormous.
    if (Math.max(w, h) > MAX_DIM) {
      const k = MAX_DIM / Math.max(w, h);
      const small = document.createElement('canvas');
      small.width = Math.round(w * k);
      small.height = Math.round(h * k);
      small.getContext('2d')!.drawImage(full, 0, 0, small.width, small.height);
      return small.toDataURL('image/png');
    }
    return full.toDataURL('image/png');
  } catch {
    return null;
  }
}

/** Resolve a pdfjs object via the callback form (the sync form throws for
 *  image objects even when their data has already arrived). */
function objsGet(objs: any, name: string): Promise<any> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), 10000);
    try {
      objs.get(
        name,
        (img: any) => { clearTimeout(t); resolve(img); },
        () => { clearTimeout(t); resolve(null); },
      );
    } catch {
      clearTimeout(t);
      resolve(null);
    }
  });
}

/**
 * Extract every embedded raster image from a PDF. Vector figures have no
 * embedded raster — use region snap for those.
 */
export async function extractFigures(
  bytes: Uint8Array,
  sourceIdx: number,
  onProgress?: (done: number, total: number) => void,
): Promise<ExtractedFigure[]> {
  // pdfjs transfers (detaches) the buffer it is given — always pass a copy.
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const figures: ExtractedFigure[] = [];
  const seen = new Set<string>();
  for (let p = 1; p <= doc.numPages; p++) {
    try {
      const page = await doc.getPage(p);
      const ops = await page.getOperatorList();
      const jobs: Promise<void>[] = [];
      let hasNamed = false;
      for (let j = 0; j < ops.fnArray.length; j++) {
        const fn = ops.fnArray[j];
        if (fn === pdfjs.OPS.paintImageXObject || fn === pdfjs.OPS.paintImageXObjectRepeat) {
          const name = ops.argsArray[j][0];
          const key = `${p}:${name}`;
          if (seen.has(key)) continue;
          seen.add(key);
          hasNamed = true;
          jobs.push((async () => {
            let img = await objsGet(page.objs, name);
            if (!img) img = await objsGet((page as any).commonObjs, name);
            const dataUrl = img && imageToDataUrl(img);
            if (dataUrl) {
              figures.push({ sourceIdx, page: p, num: 0, width: img.width, height: img.height, dataUrl });
            }
          })());
        } else if (fn === pdfjs.OPS.paintInlineImageXObject) {
          const img = ops.argsArray[j][0];
          const dataUrl = imageToDataUrl(img);
          if (dataUrl) {
            figures.push({ sourceIdx, page: p, num: 0, width: img.width, height: img.height, dataUrl });
          }
        }
      }
      if (hasNamed) {
        // With a real worker, image data is only sent when a render needs it —
        // do a tiny throwaway render to force resolution, then the callbacks land.
        try {
          const base = page.getViewport({ scale: 1 });
          const tiny = page.getViewport({ scale: Math.min(0.1, 32 / Math.max(base.width, base.height)) });
          const scratch = document.createElement('canvas');
          scratch.width = Math.max(1, Math.ceil(tiny.width));
          scratch.height = Math.max(1, Math.ceil(tiny.height));
          await page.render({ canvas: scratch, viewport: tiny }).promise;
        } catch {
          // render failed — callbacks time out and the page is skipped
        }
      }
      await Promise.all(jobs);
      // Number the page's figures in extraction order.
      let n = 0;
      for (const f of figures) {
        if (f.page === p && f.sourceIdx === sourceIdx && f.num === 0) f.num = ++n;
      }
    } catch {
      // page failed — keep going with the rest
    }
    onProgress?.(p, doc.numPages);
  }
  return figures;
}

/** Render one page to a canvas at the given scale (scale 1 = 72 DPI). */
export async function renderPageCanvas(
  bytes: Uint8Array,
  page1: number,
  scale: number,
): Promise<HTMLCanvasElement> {
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const page = await doc.getPage(page1);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport }).promise;
  return canvas;
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
