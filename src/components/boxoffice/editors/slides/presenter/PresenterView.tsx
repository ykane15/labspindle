// =====================================================================
// BoxOffice Slides — Presenter view
// =====================================================================

import { useEffect, useState, useRef } from 'react';
import type { Slide } from '../types';
import { CANVAS_W, CANVAS_H } from '../types';

interface Props {
  slides: Slide[];
  startIndex: number;
  renderSlide: (slide: Slide, scale: number, interactive: boolean) => React.ReactNode;
  lang: 'en' | 'zh';
  onExit: () => void;
}

function formatTime(d: Date) {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatElapsed(seconds: number) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function PresenterView({ slides, startIndex, renderSlide, lang, onExit }: Props) {
  const visible = slides.filter((s) => !s.hidden);
  const [index, setIndex] = useState(Math.min(startIndex, Math.max(0, visible.length - 1)));
  const [elapsed, setElapsed] = useState(0);
  const [clock, setClock] = useState(new Date());
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    timerRef.current = window.setInterval(() => {
      setElapsed((v) => v + 1);
      setClock(new Date());
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        if (index < visible.length - 1) setIndex((i) => i + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (index > 0) setIndex((i) => i - 1);
      } else if (e.key === 'Escape') {
        onExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, visible.length, onExit]);

  const current = visible[index];
  const next = visible[index + 1];

  const t = {
    current: lang === 'zh' ? '当前幻灯片' : 'Current Slide',
    next: lang === 'zh' ? '下一张' : 'Next Slide',
    notes: lang === 'zh' ? '备注' : 'Notes',
    elapsed: lang === 'zh' ? '已用时间' : 'Elapsed',
    clock: lang === 'zh' ? '当前时间' : 'Clock',
    exit: lang === 'zh' ? '退出' : 'Exit',
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black presenter-view p-4">
      <div className="presenter-view-main">
        <div className="text-white/60 text-sm mb-2 flex justify-between items-center">
          <span>{t.current}</span>
          <div className="flex gap-4">
            <span>{t.elapsed}: {formatElapsed(elapsed)}</span>
            <span>{t.clock}: {formatTime(clock)}</span>
          </div>
        </div>
        <div className="bg-white rounded overflow-hidden flex-1 flex items-center justify-center">
          {current && renderSlide(current, Math.min(
            (window.innerWidth * 0.55) / CANVAS_W,
            (window.innerHeight * 0.65) / CANVAS_H
          ), false)}
        </div>
      </div>
      <div className="presenter-view-side flex flex-col gap-4">
        <div className="flex-1 flex flex-col">
          <div className="text-white/60 text-sm mb-2">{t.next}</div>
          <div className="bg-white rounded overflow-hidden flex-1 flex items-center justify-center">
            {next && renderSlide(next, Math.min(
              (window.innerWidth * 0.25) / CANVAS_W,
              (window.innerHeight * 0.28) / CANVAS_H
            ), false)}
          </div>
        </div>
        <div className="flex-1 flex flex-col bg-[var(--bg-card)] rounded p-3 overflow-hidden">
          <div className="text-ink-500 text-sm mb-2 font-semibold">{t.notes}</div>
          <textarea
            className="flex-1 textarea text-sm resize-none"
            value={current?.notes || ''}
            readOnly
          />
        </div>
        <div className="flex justify-between items-center">
          <button onClick={onExit} className="btn-danger text-xs">{t.exit}</button>
          <div className="text-white/70 text-sm">{index + 1} / {visible.length}</div>
          <div className="flex gap-2">
            <button onClick={() => setIndex((i) => Math.max(0, i - 1))} className="btn-secondary text-xs">‹</button>
            <button onClick={() => setIndex((i) => Math.min(visible.length - 1, i + 1))} className="btn-secondary text-xs">›</button>
          </div>
        </div>
      </div>
    </div>
  );
}
