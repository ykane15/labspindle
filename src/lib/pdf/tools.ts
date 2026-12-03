// =====================================================================
// BoxOffice PDF Tools — pure PDF operations (pdf-lib, vendored UMD)
// All functions take/return raw bytes so they are testable outside the UI.
// =====================================================================

import '@/vendor/pdf-lib.min.js';

// The vendored UMD sets `self.PDFLib` in the browser (= globalThis).
const PDFLib = (): any => (globalThis as any).PDFLib;

export interface PageRef {
  /** Index into the sources array. */
  src: number;
  /** Page index inside that source (0-based). */
  page: number;
  /** Extra rotation in degrees (0/90/180/270), applied on top of the source rotation. */
  rotate: number;
  /**
   * Arbitrary content rotation in degrees (counterclockwise-positive) —
   * deskew for crooked scans. Vector-preserving: the page content is
   * wrapped in a rotation matrix and shrunk just enough to stay on-page.
   */
  skew?: number;
}

export type StampPosition =
  | 'center'
  | 'watermark' // diagonal across the page
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

export interface TextStamp {
  text: string;
  /** Font size in pt. */
  size: number;
  /** Hex color like '#dc2626'. */
  color: string;
  /** 0–1 */
  opacity: number;
  position: StampPosition;
  /** 'all' or list of output page indexes (0-based). */
  pages: 'all' | number[];
}

export interface ImageStamp {
  bytes: Uint8Array;
  kind: 'png' | 'jpg';
  /** Width in pt; height keeps aspect ratio. */
  width: number;
  opacity: number;
  position: StampPosition;
  pages: 'all' | number[];
}

export function hexToRgb01(hex: string): { r: number; g: number; b: number } {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return { r: 0.86, g: 0.15, b: 0.15 };
  const n = parseInt(m[1], 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

function stampXY(
  position: StampPosition,
  pageW: number,
  pageH: number,
  w: number,
  h: number,
): { x: number; y: number; rotateDeg: number } {
  const margin = 36;
  switch (position) {
    case 'center':
      return { x: (pageW - w) / 2, y: (pageH - h) / 2, rotateDeg: 0 };
    case 'watermark':
      return { x: pageW / 2 - w / 2, y: pageH / 2 - h / 2, rotateDeg: 45 };
    case 'top-left':
      return { x: margin, y: pageH - margin - h, rotateDeg: 0 };
    case 'top-right':
      return { x: pageW - margin - w, y: pageH - margin - h, rotateDeg: 0 };
    case 'bottom-left':
      return { x: margin, y: margin, rotateDeg: 0 };
    case 'bottom-right':
      return { x: pageW - margin - w, y: margin, rotateDeg: 0 };
  }
}

/** Page count + per-page sizes of a PDF, without rendering. */
export async function pdfInfo(bytes: Uint8Array): Promise<{ pageCount: number }> {
  const { PDFDocument } = PDFLib();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return { pageCount: doc.getPageCount() };
}

/** Format a matrix number for a content stream (no exponent notation). */
const fmtNum = (n: number): string => String(Number(n.toFixed(6)));

/**
 * Prepend `prefixOps` and append a matching `Q` to a page's content stream,
 * so the wrapped operators apply to everything already on the page.
 */
function wrapPageContent(doc: any, page: any, prefixOps: string): void {
  const { PDFArray, PDFName } = PDFLib();
  const ctx = doc.context;
  const node = page.node;
  const prefixRef = ctx.register(ctx.stream(prefixOps));
  const suffixRef = ctx.register(ctx.stream('Q\n'));
  const contents = node.Contents();
  let arr: any;
  if (!contents) {
    arr = PDFArray.withContext(ctx);
    node.set(PDFName.of('Contents'), arr);
  } else {
    const looked = ctx.lookup(contents);
    if (looked instanceof PDFArray) {
      arr = looked;
    } else {
      // single stream (direct or ref) → normalize into an array
      arr = PDFArray.withContext(ctx);
      arr.push(contents);
      node.set(PDFName.of('Contents'), arr);
    }
  }
  arr.insert(0, prefixRef);
  arr.push(suffixRef);
}

/**
 * Build a new PDF from ordered page references across one or more source
 * documents, applying per-page extra rotation and optional stamps.
 */
export async function buildPdf(
  sources: Uint8Array[],
  pages: PageRef[],
  textStamp?: TextStamp | null,
  imageStamp?: ImageStamp | null,
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib();
  if (pages.length === 0) throw new Error('No pages selected');

  const out = await PDFDocument.create();
  const srcDocs: any[] = [];
  for (const bytes of sources) {
    srcDocs.push(await PDFDocument.load(bytes, { ignoreEncryption: true }));
  }

  // copyPages per source, preserving requested order.
  const bySrc = new Map<number, number[]>();
  pages.forEach((p, i) => {
    if (!bySrc.has(p.src)) bySrc.set(p.src, []);
    bySrc.get(p.src)!.push(i);
  });
  const outPages: any[] = new Array(pages.length);
  for (const [srcIdx, outIdxs] of bySrc) {
    const srcPages = outIdxs.map((i) => pages[i].page);
    const copied = await out.copyPages(srcDocs[srcIdx], srcPages);
    copied.forEach((pg: any, k: number) => {
      outPages[outIdxs[k]] = pg;
    });
  }
  for (const pg of outPages) out.addPage(pg);

  // Extra rotation on top of the source rotation.
  pages.forEach((p, i) => {
    if (!p.rotate) return;
    const page = out.getPage(i);
    const base = page.getRotation().angle || 0;
    page.setRotation(degrees((base + p.rotate) % 360));
  });

  // Arbitrary-angle deskew: rotate the page CONTENT about its center,
  // shrunk just enough that the rotated corners stay inside the page box.
  // Pure vector transform — text stays selectable, no rasterization.
  pages.forEach((p, i) => {
    if (!p.skew) return;
    const page = out.getPage(i);
    const mb = page.getMediaBox();
    const w = mb.width;
    const h = mb.height;
    const rad = (p.skew * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    // Fit scale: rotated bounding box (w|cos|+h|sin|)×(w|sin|+h|cos|) must fit w×h.
    const s = Math.min(
      w / (w * Math.abs(cos) + h * Math.abs(sin)),
      h / (w * Math.abs(sin) + h * Math.abs(cos)),
    );
    const cx = mb.x + w / 2;
    const cy = mb.y + h / 2;
    // M = T(c) · R(θ) · S(s) · T(−c)   (CCW-positive, PDF y-up space)
    const a = s * cos;
    const b = s * sin;
    const c = -s * sin;
    const d = s * cos;
    const e = cx - a * cx - c * cy;
    const f = cy - b * cx - d * cy;
    wrapPageContent(out, page, `q\n${fmtNum(a)} ${fmtNum(b)} ${fmtNum(c)} ${fmtNum(d)} ${fmtNum(e)} ${fmtNum(f)} cm\n`);
  });

  // Text stamp.
  if (textStamp && textStamp.text.trim()) {
    const font = await out.embedFont(StandardFonts.HelveticaBold);
    const color = hexToRgb01(textStamp.color);
    out.getPages().forEach((page: any, i: number) => {
      if (textStamp.pages !== 'all' && !textStamp.pages.includes(i)) return;
      const { width, height } = page.getSize();
      const textWidth = font.widthOfTextAtSize(textStamp.text, textStamp.size);
      const textHeight = textStamp.size * 1.2;
      const { x, y, rotateDeg } = stampXY(textStamp.position, width, height, textWidth, textHeight);
      page.drawText(textStamp.text, {
        x,
        y,
        size: textStamp.size,
        font,
        color: rgb(color.r, color.g, color.b),
        opacity: textStamp.opacity,
        rotate: degrees(rotateDeg),
      });
    });
  }

  // Image stamp.
  if (imageStamp && imageStamp.bytes.length > 0) {
    const img = imageStamp.kind === 'png'
      ? await out.embedPng(imageStamp.bytes)
      : await out.embedJpg(imageStamp.bytes);
    const scale = imageStamp.width / img.width;
    const w = imageStamp.width;
    const h = img.height * scale;
    out.getPages().forEach((page: any, i: number) => {
      if (imageStamp.pages !== 'all' && !imageStamp.pages.includes(i)) return;
      const { width, height } = page.getSize();
      const { x, y } = stampXY(imageStamp.position, width, height, w, h);
      page.drawImage(img, { x, y, width: w, height: h, opacity: imageStamp.opacity });
    });
  }

  return out.save();
}
