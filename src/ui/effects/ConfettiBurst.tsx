import { useMemo } from 'react';
import type { CSSProperties } from 'react';

const CONFETTI_COLORS = ['#6d3bff', '#0f9d63', '#0d7d99', '#b3861b', '#d1425a'];

interface ConfettiPieceVars extends CSSProperties {
  '--dx': string;
  '--dy': string;
  '--rot': string;
  '--delay': string;
}

interface ConfettiBurstProps {
  /** Number of pieces — fewer/smaller for a compact "pop around this number" burst, more for a
   * bigger celebration like the save-pathway button's. */
  count?: number;
  /** Min/max radius the pieces fly out to, in px — kept small for the inline scholarship stat so
   * the burst stays around the number instead of spilling across neighboring stats. */
  minDistance?: number;
  maxDistance?: number;
  /** Piece size in px — smaller for the compact inline variant. */
  pieceWidth?: number;
  pieceHeight?: number;
}

/**
 * A one-shot burst of colored pieces radiating from wherever this is mounted — the parent
 * positions it (see save-pathway-button__trigger and summary-bar__stat--sparkle-host), this just
 * supplies the randomized per-piece trajectories so no two bursts look identical.
 */
export function ConfettiBurst({
  count = 18,
  minDistance = 36,
  maxDistance = 82,
  pieceWidth = 6,
  pieceHeight = 9,
}: ConfettiBurstProps) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = Math.random() * Math.PI * 2;
        const distance = minDistance + Math.random() * (maxDistance - minDistance);
        return {
          dx: `${Math.cos(angle) * distance}px`,
          dy: `${Math.sin(angle) * distance - minDistance * 0.5}px`,
          rot: `${Math.round(Math.random() * 720 - 360)}deg`,
          delay: `${Math.round(Math.random() * 110)}ms`,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        };
      }),
    [count, minDistance, maxDistance],
  );

  return (
    <span className="confetti-burst" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-burst__piece"
          style={
            {
              '--dx': p.dx,
              '--dy': p.dy,
              '--rot': p.rot,
              '--delay': p.delay,
              background: p.color,
              width: `${pieceWidth}px`,
              height: `${pieceHeight}px`,
            } as ConfettiPieceVars
          }
        />
      ))}
    </span>
  );
}
