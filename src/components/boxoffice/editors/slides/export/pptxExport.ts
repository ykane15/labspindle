// =====================================================================
// BoxOffice Slides — PPTX export
// =====================================================================

import PptxGenJS from 'pptxgenjs';
import type { SlidesData, SlideElement, SlideElementStyle } from '../types';
import { pxToIn, hexForPptx } from '../utils';

function elementToPptxTextOpts(el: SlideElement): PptxGenJS.TextPropsOptions {
  const s = el.style || {};
  return {
    x: pxToIn(el.x),
    y: pxToIn(el.y),
    w: pxToIn(el.w),
    h: pxToIn(el.h),
    fontSize: (s.fontSize || 18) * 0.75,
    bold: s.bold,
    italic: s.italic,
    underline: { style: s.underline ? 'sng' : 'none' },
    color: hexForPptx(s.color),
    align: s.align || 'left',
    bullet: s.bullet,
    valign: 'top',
  };
}

function styleForShapeFill(s: SlideElementStyle | undefined): PptxGenJS.ShapeFillProps {
  return { color: hexForPptx(s?.backgroundColor) || 'FFFFFF' };
}

function styleForShapeLine(s: SlideElementStyle | undefined): PptxGenJS.ShapeLineProps {
  return {
    color: hexForPptx(s?.borderColor || s?.color) || '475569',
    width: s?.borderWidth || 1,
  };
}

export async function slidesToPptxBlob(data: SlidesData, title: string): Promise<Blob> {
  const pres = new PptxGenJS();
  pres.title = title;
  const ratio = data.slideSize?.ratio || '16:9';
  pres.layout = ratio === '4:3' ? 'LAYOUT_4x3' : 'LAYOUT_16x9';

  data.slides.forEach((slide) => {
    const pSlide = pres.addSlide();
    pSlide.background = { color: hexForPptx(slide.bg || data.masterSlide?.bg || '#ffffff') };

    if (slide.transition && slide.transition.type && slide.transition.type !== 'none') {
      try {
        (pSlide as any).addTransition({ type: slide.transition.type, duration: slide.transition.duration });
      } catch {
        // PptxGenJS may not support transitions in this version
      }
    }

    slide.elements.forEach((el) => {
      const x = pxToIn(el.x);
      const y = pxToIn(el.y);
      const w = pxToIn(el.w);
      const h = pxToIn(el.h);
      const s = el.style || {};

      switch (el.type) {
        case 'text': {
          pSlide.addText(el.content || '', elementToPptxTextOpts(el));
          break;
        }
        case 'image':
        case 'chart':
        case 'equation': {
          const src = el.src;
          if (src) {
            pSlide.addImage({ path: src, x, y, w, h });
          }
          break;
        }
        case 'rect': {
          pSlide.addShape('rect', {
            x, y, w, h,
            fill: styleForShapeFill(s),
            line: styleForShapeLine(s),
          });
          break;
        }
        case 'circle': {
          pSlide.addShape('ellipse', {
            x, y, w, h,
            fill: styleForShapeFill(s),
            line: styleForShapeLine(s),
          });
          break;
        }
        case 'line': {
          pSlide.addShape('line', {
            x, y, w, h,
            line: { color: hexForPptx(s.borderColor || s.color), width: s.borderWidth || 2 },
          });
          break;
        }
        case 'arrow': {
          pSlide.addShape('rightArrow', {
            x, y, w, h,
            line: { color: hexForPptx(s.borderColor || s.color), width: s.borderWidth || 2 },
            fill: { color: hexForPptx(s.borderColor || s.color) || '475569' },
          });
          break;
        }
        case 'table': {
          const rows = Array.isArray(el.data) ? el.data : [[el.content || '']];
          const cellH = h / Math.max(rows.length, 1);
          const table = rows.map((row: string[]) =>
            row.map((cell: string) => ({
              text: String(cell ?? ''),
              options: {
                fontSize: (s.fontSize || 14) * 0.75,
                color: hexForPptx(s.color),
                align: s.align || 'left',
                fill: { color: hexForPptx(s.backgroundColor) || 'FFFFFF' },
              },
            }))
          );
          pSlide.addTable(table, {
            x, y, w, h,
            rowH: pxToIn(cellH),
            border: { color: hexForPptx(s.borderColor) || 'CBD5E1', pt: s.borderWidth || 1 },
            colW: rows[0]?.map(() => pxToIn(w / Math.max(rows[0].length, 1))),
          });
          break;
        }
        default:
          break;
      }
    });
  });

  return pres.write({ outputType: 'blob' }) as Promise<Blob>;
}
