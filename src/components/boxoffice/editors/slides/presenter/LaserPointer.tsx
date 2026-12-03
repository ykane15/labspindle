// =====================================================================
// BoxOffice Slides — Laser pointer
// =====================================================================

import { useEffect, useState } from 'react';

export function LaserPointer() {
  const [pos, setPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  return (
    <div
      className="fixed z-[90] pointer-events-none rounded-full"
      style={{
        left: pos.x - 6,
        top: pos.y - 6,
        width: 12,
        height: 12,
        backgroundColor: 'rgba(255, 0, 0, 0.85)',
        boxShadow: '0 0 8px rgba(255, 0, 0, 0.8), 0 0 16px rgba(255, 0, 0, 0.4)',
      }}
    />
  );
}
