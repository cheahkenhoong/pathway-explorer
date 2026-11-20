import { useState } from 'react';
import { campusReelsFor } from '../../graph/reelPlacement';
import { InstagramEmbed } from '../media/InstagramEmbed';

/**
 * The Campus Tour in a university's details: that university's Campus Unboxing reels from Instagram, one on show at a time
 * (Part 1, Part 2 … to switch between). A university with no reel yet keeps the "Campus Tour" placeholder.
 */
export function CampusTour({ universityId }: { universityId: string | null }) {
  const reels = campusReelsFor(universityId);
  const [index, setIndex] = useState(0);

  if (reels.length === 0) return <div className="programme-info-modal__video">▶ Campus Tour (2:34)</div>;

  const current = reels[Math.min(index, reels.length - 1)];
  return (
    <div className="campus-tour">
      {reels.length > 1 && (
        <div className="campus-tour__parts" role="tablist" aria-label="Campus tour videos">
          {reels.map((reel, i) => (
            <button
              key={reel.url}
              type="button"
              role="tab"
              aria-selected={reel === current}
              className={`campus-tour__part${reel === current ? ' campus-tour__part--active' : ''}`}
              title={reel.title}
              onClick={() => setIndex(i)}
            >
              {reels.length > 1 ? `Part ${i + 1}` : 'Video'}
            </button>
          ))}
        </div>
      )}
      <p className="campus-tour__title">▶ {current.title}</p>
      <InstagramEmbed key={current.url} url={current.url} />
    </div>
  );
}
