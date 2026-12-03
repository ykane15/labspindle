// =====================================================================
// BoxOffice Slides — Fullscreen slideshow
// =====================================================================

import { useEffect, useRef, useState } from 'react';
import type { Slide, Transition } from '../types';
import { CANVAS_W, CANVAS_H } from '../types';
import { LaserPointer } from './LaserPointer';

interface Props {
  slides: Slide[];
  startIndex: number;
  renderSlide: (slide: Slide, scale: number, interactive: boolean) => React.ReactNode;
  lang: 'en' | 'zh';
  onExit: () => void;
}

export function SlideShow({ slides, startIndex, renderSlide, lang, onExit }: Props) {
  const visible = slides.filter((s) => !s.hidden);
  const [index, setIndex] = useState(Math.min(startIndex, Math.max(0, visible.length - 1)));
  const [transition, setTransition] = useState<Transition | null>(null);
  const [laser, setLaser] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (el?.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        goPrev();
      } else if (e.key === 'Escape') {
        onExit();
      } else if (e.key.toLowerCase() === 'l') {
        setLaser((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, visible.length, onExit]);

  useEffect(() => {
    const current = visible[index];
    if (current?.transition) {
      setTransition(current.transition);
      const t = setTimeout(() => setTransition(null), (current.transition.duration || 0.5) * 1000);
      return () => clearTimeout(t);
    }
  }, [index, visible]);

  const goNext = () => {
    if (index < visible.length - 1) setIndex((i) => i + 1);
  };
  const goPrev = () => {
    if (index > 0) setIndex((i) => i - 1);
  };

  const current = visible[index];
  const scale = Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H) * 0.9;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[80] bg-black flex items-center justify-center"
      onClick={goNext}
    >
      <button
        onClick={(e) => { e.stopPropagation(); onExit(); }}
        className="absolute top-4 right-4 text-white/70 hover:text-white text-sm z-10"
      >
        {lang === 'zh' ? '退出放映 (Esc)' : 'Exit (Esc)'}
      </button>
      <button
        onClick={(e) => { e.stopPropagation(); goPrev(); }}
        className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50 hover:text-white z-10"
      >
        ‹
      </button>
      <div className={`max-w-full max-h-full transition-all ${transitionClass(transition)}`}>
        {current && renderSlide(current, scale, false)}
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); goNext(); }}
        className="absolute right-4 top-1/2 -translate-y-1/2 text-white/50 hover:text-white z-10"
      >
        ›
      </button>
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/60 text-sm z-10">
        {index + 1} / {visible.length}
      </div>
      {laser && <LaserPointer />}
    </div>
  );
}

function transitionClass(t: Transition | null): string {
  if (!t || t.type === 'none') return '';
  return `slide-transition-${t.type}`;
}
