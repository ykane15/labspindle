// =====================================================================
// BoxOffice Slides — shared types
// =====================================================================

export type SlideElementType = 'text' | 'image' | 'rect' | 'circle' | 'line' | 'arrow' | 'table' | 'chart' | 'equation';

export interface ChartDataPoint {
  name: string;
  value: number;
  [key: string]: string | number;
}

export interface SlideElementStyle {
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  align?: 'left' | 'center' | 'right';
  bullet?: boolean;
  numbered?: boolean;
  rotation?: number;
  flipH?: boolean;
  flipV?: boolean;
  borderRadius?: number;
}

export interface SlideElement {
  id: string;
  type: SlideElementType;
  x: number;
  y: number;
  w: number;
  h: number;
  content?: string;
  src?: string;
  style?: SlideElementStyle;
  data?: unknown;
  animation?: Animation;
  groupId?: string;
}

export interface Slide {
  id: string;
  bg: string;
  layout: string;
  elements: SlideElement[];
  notes: string;
  transition: Transition;
  hidden: boolean;
}

export interface MasterSlide {
  bg: string;
  fontFamily: string;
  titleColor: string;
  bodyColor: string;
  logo?: string;
  footer: string;
}

export interface Transition {
  type: 'none' | 'fade' | 'push' | 'wipe' | 'split' | 'reveal' | 'cover';
  duration: number;
  direction?: string;
}

export interface Animation {
  type: 'appear' | 'fade' | 'flyIn' | 'zoom' | 'wipe';
  trigger: 'onClick' | 'withPrevious' | 'afterPrevious';
  duration: number;
  delay: number;
  order: number;
}

export interface SlideSize {
  w: number;
  h: number;
  ratio: '16:9' | '4:3' | 'custom';
}

export interface SlidesData {
  slides: Slide[];
  masterSlide: MasterSlide;
  theme: string;
  slideSize: SlideSize;
  citations: number[];
}

export const CANVAS_W = 960;
export const CANVAS_H = 540;
export const THUMB_W = 160;
export const PX_PER_INCH = 96;

export type SlideLayout =
  | 'title'
  | 'title-and-content'
  | 'two-content'
  | 'comparison'
  | 'blank'
  | 'title-only'
  | 'content-with-caption';

export const SLIDE_LAYOUTS: { id: SlideLayout; label: string; labelZh: string }[] = [
  { id: 'title', label: 'Title Slide', labelZh: '标题幻灯片' },
  { id: 'title-and-content', label: 'Title and Content', labelZh: '标题和内容' },
  { id: 'two-content', label: 'Two Content', labelZh: '两栏内容' },
  { id: 'comparison', label: 'Comparison', labelZh: '比较' },
  { id: 'blank', label: 'Blank', labelZh: '空白' },
  { id: 'title-only', label: 'Title Only', labelZh: '仅标题' },
  { id: 'content-with-caption', label: 'Content with Caption', labelZh: '带说明的内容' },
];
