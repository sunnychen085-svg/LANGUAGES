import { useEffect, useRef, useState } from 'react';
import { CatCalendarStamp } from './CatStamps';

interface PawBurst {
  id: number;
  x: number;
  y: number;
  seed: string;
  size: number;
}

interface ClickPawOverlayProps {
  enabled: boolean;
}

const MAX_ACTIVE_PAWS = 16;
const PAW_LIFETIME_MS = 950;

/**
 * Global non-blocking overlay that stamps a randomized cute cat paw print
 * anywhere the user clicks on the screen (including empty whitespace).
 */
export function ClickPawOverlay({ enabled }: ClickPawOverlayProps) {
  const [paws, setPaws] = useState<PawBurst[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    if (!enabled) {
      setPaws([]);
      return;
    }

    const handlePointerDown = (e: PointerEvent) => {
      // Only respond to primary clicks / taps
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      const id = nextIdRef.current++;
      const seed = `click_paw_${id}_${Math.round(e.clientX)}_${Math.round(e.clientY)}_${Date.now() % 997}`;
      const size = 28 + (id % 3) * 4; // 28px, 32px, 36px gentle variation

      setPaws((prev) => {
        const next = [...prev, { id, x: e.clientX, y: e.clientY, seed, size }];
        return next.length > MAX_ACTIVE_PAWS ? next.slice(next.length - MAX_ACTIVE_PAWS) : next;
      });

      const timer = window.setTimeout(() => {
        setPaws((prev) => prev.filter((p) => p.id !== id));
      }, PAW_LIFETIME_MS);
      timersRef.current.push(timer);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, [enabled]);

  if (!enabled || paws.length === 0) return null;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-[60] overflow-hidden"
      aria-hidden="true"
    >
      {paws.map((paw) => (
        <div
          key={paw.id}
          className="fixed pointer-events-none select-none paw-stamp-pop"
          style={{
            left: paw.x - paw.size / 2,
            top: paw.y - paw.size / 2,
            width: paw.size,
            height: paw.size,
          }}
        >
          <CatCalendarStamp
            seed={paw.seed}
            mode="paw"
            isGoalMet={true}
            className="w-full h-full drop-shadow-xs"
          />
        </div>
      ))}
    </div>
  );
}
