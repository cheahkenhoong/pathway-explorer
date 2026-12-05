import { useState } from 'react';
import { TUTORIAL_VIDEO, formatClock } from '../../data/tutorialVideo';
import { TutorialModal } from './TutorialModal';

/** A slim "Tutorial · How To Use" box with a red play button and the video's length on its right, shown under the Start Here card. Clicking it opens the player. */
export function TutorialCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="tutorial-card" onClick={() => setOpen(true)} aria-label={`Watch the tutorial: ${TUTORIAL_VIDEO.title}, ${formatClock(TUTORIAL_VIDEO.durationSec)}`}>
        <span className="tutorial-card__text">
          <span className="tutorial-card__kicker">Tutorial</span>
          <span className="tutorial-card__title">{TUTORIAL_VIDEO.title}</span>
        </span>
        <span className="tutorial-card__watch">
          <svg className="tutorial-card__play" viewBox="0 0 68 48" width="34" height="24" aria-hidden="true">
            <rect width="68" height="48" rx="12" fill="#ff0000" />
            <path d="M27 14l20 10-20 10z" fill="#fff" />
          </svg>
          <span className="tutorial-card__duration">{formatClock(TUTORIAL_VIDEO.durationSec)}</span>
        </span>
      </button>
      {open && <TutorialModal onClose={() => setOpen(false)} />}
    </>
  );
}
