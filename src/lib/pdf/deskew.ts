// =====================================================================
// Skew detection for scanned pages — projection-profile analysis.
// Pure function on RGBA pixel data so it is testable outside the UI.
//
// Idea: when a text page is straight, dark pixels (text) line up in
// horizontal stripes — the per-row dark-pixel counts have high variance.
// When the page is tilted, the stripes smear and variance drops. We score
// candidate angles by that variance and keep the sharpest one.
// =====================================================================

export interface RGBAImage {
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel (canvas ImageData layout). */
  data: Uint8ClampedArray | Uint8Array;
}

/**
 * Detect the deskew correction angle for a rendered page.
 * Returns degrees, counterclockwise-positive (PDF convention) — i.e. the
 * value to hand to the page `skew` transform to straighten the scan.
 * Returns 0 when there is not enough text to decide.
 */
export function detectSkewAngle(img: RGBAImage, maxDeg = 10): number {
  const { width, height, data } = img;
  const cx = width / 2;
  const cy = height / 2;

  // Collect dark-pixel coordinates (text ink), subsampling huge pages.
  const xs: number[] = [];
  const ys: number[] = [];
  const total = width * height;
  const stride = total > 1_600_000 ? 2 : 1; // >~1600×1000 → every 2nd pixel
  for (let y = 0; y < height; y += stride) {
    const row = y * width;
    for (let x = 0; x < width; x += stride) {
      const o = (row + x) * 4;
      // luminance < 140 → ink
      if (data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114 < 140) {
        xs.push(x - cx);
        ys.push(y - cy);
      }
    }
  }
  if (xs.length < 200) return 0; // not enough text (photo / blank page)

  // Diagonal bounds the rotated y' range; 1px bins.
  const halfDiag = Math.ceil(Math.hypot(width, height) / 2) + 1;
  const binCount = halfDiag * 2 + 1;
  const bins = new Float64Array(binCount);

  const score = (deg: number): number => {
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    bins.fill(0);
    for (let i = 0; i < xs.length; i++) {
      // y' after rotating coordinates by -deg (see sign note below)
      const yp = ys[i] * cos - xs[i] * sin;
      bins[(yp + halfDiag) | 0] += 1;
    }
    // Sum of squared row counts — sharper stripes → larger value.
    let s = 0;
    for (let b = 0; b < binCount; b++) s += bins[b] * bins[b];
    return s;
  };

  // Coarse sweep, then fine refine around the best.
  let best = 0;
  let bestScore = -1;
  for (let deg = -maxDeg; deg <= maxDeg; deg += 0.25) {
    const s = score(deg);
    if (s > bestScore) {
      bestScore = s;
      best = deg;
    }
  }
  const coarse = best;
  for (let deg = coarse - 0.25; deg <= coarse + 0.25; deg += 0.05) {
    const s = score(deg);
    if (s > bestScore) {
      bestScore = s;
      best = deg;
    }
  }

  // Sign (pinned by the closed-loop test: skew a fixture by a known angle,
  // detect, expect the exact inverse): the score above peaks at α = −φ for
  // content rotated CCW by φ in PDF terms, so `best` IS the correction to
  // apply as a CCW-positive PDF content rotation.
  return Math.round(best * 100) / 100;
}
