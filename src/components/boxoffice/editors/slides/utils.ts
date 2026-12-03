// =====================================================================
// BoxOffice Slides — helpers
// =====================================================================

import type { SlideElement, MasterSlide, SlidesData, SlideSize, SlideLayout } from './types';
import { CANVAS_W, CANVAS_H } from './types';

export const genId = () => Math.random().toString(36).slice(2, 10);

export function clone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export function pxToIn(px: number) {
  return px / 96;
}

export function hexForPptx(hex?: string) {
  return (hex || '#000000').replace('#', '');
}

export function defaultMasterSlide(): MasterSlide {
  return {
    bg: '#ffffff',
    fontFamily: 'Inter, sans-serif',
    titleColor: '#0f172a',
    bodyColor: '#475569',
    footer: '',
  };
}

export function defaultSlideSize(): SlideSize {
  return { w: CANVAS_W, h: CANVAS_H, ratio: '16:9' };
}

export function defaultSlidesData(): SlidesData {
  return {
    slides: [
      {
        id: genId(),
        bg: '#ffffff',
        layout: 'title',
        elements: [
          {
            id: genId(),
            type: 'text',
            x: 40,
            y: 40,
            w: 880,
            h: 80,
            content: 'Presentation Title',
            style: { fontSize: 44, bold: true, align: 'center', color: '#0f172a' },
          },
          {
            id: genId(),
            type: 'text',
            x: 40,
            y: 160,
            w: 880,
            h: 300,
            content: 'Click to add subtitle',
            style: { fontSize: 24, align: 'center', color: '#475569' },
          },
        ],
        notes: '',
        transition: { type: 'none', duration: 0.5 },
        hidden: false,
      },
    ],
    masterSlide: defaultMasterSlide(),
    theme: 'default',
    slideSize: defaultSlideSize(),
    citations: [],
  };
}

export function migrateOldSlidesData(raw: unknown): SlidesData {
  if (!raw || typeof raw !== 'object') return defaultSlidesData();
  const maybe = raw as Partial<SlidesData>;
  if (Array.isArray(maybe.slides)) {
    return {
      slides: maybe.slides.map((s) => ({
        id: s.id || genId(),
        bg: s.bg || '#ffffff',
        layout: s.layout || 'title',
        elements: s.elements || [],
        notes: s.notes || '',
        transition: s.transition || { type: 'none', duration: 0.5 },
        hidden: s.hidden || false,
      })),
      masterSlide: maybe.masterSlide || defaultMasterSlide(),
      theme: maybe.theme || 'default',
      slideSize: maybe.slideSize || defaultSlideSize(),
      citations: maybe.citations || [],
    };
  }
  // Very old format: plain array of slides
  if (Array.isArray(raw)) {
    return {
      slides: raw.map((s) => ({
        id: s.id || genId(),
        bg: s.bg || '#ffffff',
        layout: 'title',
        elements: s.elements || [],
        notes: '',
        transition: { type: 'none', duration: 0.5 },
        hidden: false,
      })),
      masterSlide: defaultMasterSlide(),
      theme: 'default',
      slideSize: defaultSlideSize(),
      citations: [],
    };
  }
  return defaultSlidesData();
}

export function layoutPlaceholders(layout: SlideLayout): SlideElement[] {
  const title: SlideElement = {
    id: genId(),
    type: 'text',
    x: 40,
    y: 40,
    w: 880,
    h: 70,
    content: 'Click to add title',
    style: { fontSize: 36, bold: true, align: 'left', color: '#0f172a' },
  };
  const body: SlideElement = {
    id: genId(),
    type: 'text',
    x: 40,
    y: 130,
    w: 560,
    h: 360,
    content: 'Click to add text',
    style: { fontSize: 20, align: 'left', color: '#475569' },
  };
  const rightBody: SlideElement = {
    id: genId(),
    type: 'text',
    x: 620,
    y: 130,
    w: 300,
    h: 360,
    content: 'Click to add text',
    style: { fontSize: 20, align: 'left', color: '#475569' },
  };
  const caption: SlideElement = {
    id: genId(),
    type: 'text',
    x: 620,
    y: 130,
    w: 300,
    h: 360,
    content: 'Click to add caption',
    style: { fontSize: 18, align: 'left', color: '#475569' },
  };

  switch (layout) {
    case 'title':
      return [
        {
          ...title,
          y: 120,
          h: 100,
          style: { ...title.style, fontSize: 44, align: 'center' },
        },
        {
          id: genId(),
          type: 'text',
          x: 40,
          y: 280,
          w: 880,
          h: 80,
          content: 'Click to add subtitle',
          style: { fontSize: 24, align: 'center', color: '#475569' },
        },
      ];
    case 'title-and-content':
      return [title, body];
    case 'two-content':
      return [title, body, rightBody];
    case 'comparison':
      return [
        title,
        { ...body, w: 430 },
        { ...rightBody, x: 490, w: 430 },
      ];
    case 'blank':
      return [];
    case 'title-only':
      return [title];
    case 'content-with-caption':
      return [
        title,
        { ...body, w: 540 },
        { ...caption },
      ];
    default:
      return [title, body];
  }
}

export function formatCitation(style: 'apa' | 'mla' | 'ieee' | 'nature', note: {
  title: string;
  authors: string;
  journal: string;
  year: string;
  doi: string;
}): string {
  const authors = note.authors || 'Unknown';
  const year = note.year || 'n.d.';
  const title = note.title || 'Untitled';
  const journal = note.journal || '';
  const doi = note.doi || '';

  switch (style) {
    case 'apa':
      return `${authors} (${year}). ${title}.${journal ? ` ${journal}.` : ''}${doi ? ` https://doi.org/${doi}` : ''}`;
    case 'mla':
      return `${authors}. "${title}." ${journal}${journal ? ',' : ''} ${year}.${doi ? ` DOI:${doi}.` : ''}`;
    case 'ieee':
      return `[1] ${authors}, "${title}," ${journal}, ${year}.${doi ? ` DOI: ${doi}.` : ''}`;
    case 'nature':
      return `${authors.replace(/,/g, '')} ${title}. ${journal} ${year}.${doi ? ` https://doi.org/${doi}` : ''}`;
    default:
      return `${authors} (${year}). ${title}.${journal ? ` ${journal}.` : ''}`;
  }
}

export async function svgToPngDataUrl(svgEl: SVGSVGElement, width?: number, height?: number): Promise<string> {
  const svgData = new XMLSerializer().serializeToString(svgEl);
  const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  const rect = svgEl.getBoundingClientRect();
  const w = width || rect.width || 400;
  const h = height || rect.height || 300;
  return new Promise((resolve, reject) => {
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('canvas context'));
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = url;
  });
}

export function dataUrlToImageSize(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.width, height: img.height });
    img.onerror = reject;
    img.src = src;
  });
}

export function safeFileName(base: string) {
  return base.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 50) || 'slides';
}

export function deepMerge<T extends Record<string, unknown>>(target: T, source: Partial<T>): T {
  const result = clone(target);
  for (const key of Object.keys(source)) {
    const sVal = source[key as keyof Partial<T>];
    const tVal = result[key as keyof T];
    if (sVal && typeof sVal === 'object' && !Array.isArray(sVal) && tVal && typeof tVal === 'object' && !Array.isArray(tVal)) {
      (result as any)[key] = deepMerge(tVal as Record<string, unknown>, sVal as Record<string, unknown>);
    } else {
      (result as any)[key] = sVal;
    }
  }
  return result;
}
