import { useState } from 'react';
import { TUTORIAL_VIDEO, formatClock } from '../../data/tutorialVideo';
import { TutorialModal } from './TutorialModal';

/** The video-style "Tutorial · How To Use" box shown under the Start Here card. Clicking it opens the player. */
export function TutorialCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="tutorial-card" onClick={() => setOpen(true)} aria-label="Watch the tutorial: How To Use">
        <span className="tutorial-card__thumb">
          <span className="tutorial-card__play" aria-hidden="true">
            <svg viewBox="0 0 68 48" width="44" height="31">
              <rect width="68" height="48" rx="12" fill="#ff0000" />
              <path d="M27 14l20 10-20 10z" fill="#fff" />
            </svg>
          </span>
          <span className="tutorial-card__duration">{formatClock(TUTORIAL_VIDEO.durationSec)}</span>
        </span>
        <span className="tutorial-card__text">
          <span className="tutorial-card__kicker">Tutorial</span>
          <span className="tutorial-card__title">{TUTORIAL_VIDEO.title}</span>
        </span>
      </button>
      {open && <TutorialModal onClose={() => setOpen(false)} />}
    </>
  );
}
