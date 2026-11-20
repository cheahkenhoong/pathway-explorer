import { useEffect, useRef, useState } from 'react';
import { TUTORIAL_VIDEO, chapterAt, formatClock } from '../../data/tutorialVideo';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };
const { durationSec, chapters, src, poster } = TUTORIAL_VIDEO;

/** The tutorial window: a player on top, the chapter timestamps below. With no real video yet it runs a
 * simulated player (a clock that advances while "playing"); with `src` set it plays the real file. */
export function TutorialModal({ onClose }: { onClose: () => void }) {
  const [sec, setSec] = useState(0);
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  /** Set when the browser cannot play the file, so the student gets a way forward instead of a dead player. */
  const [failed, setFailed] = useState(false);

  // Simulated playback only; a real <video> drives `sec` through its own timeupdate event.
  useEffect(() => {
    if (src || !playing) return;
    const id = window.setInterval(() => {
      setSec((s) => {
        if (s + 1 >= durationSec) {
          setPlaying(false);
          return durationSec;
        }
        return s + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const seek = (to: number, play = true) => {
    const clamped = Math.min(Math.max(0, to), durationSec);
    setSec(clamped);
    if (videoRef.current) {
      videoRef.current.currentTime = clamped;
      if (play) videoRef.current.play().catch(() => {});
    }
    if (play) setPlaying(true);
  };

  const toggle = () => {
    const v = videoRef.current;
    if (v) {
      if (v.paused) v.play().catch(() => {});
      else v.pause();
      return;
    }
    if (sec >= durationSec) setSec(0);
    setPlaying((p) => !p);
  };

  const current = chapterAt(chapters, sec);

  return (
    <div className="modal-overlay" onClick={onClose} {...WALL_GARDEN_EXEMPT_PROPS}>
      <div className="modal-surface tutorial-modal" role="dialog" aria-label="Tutorial: How To Use" onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header">
          <span className="modal-surface__title">Tutorial: {TUTORIAL_VIDEO.title}</span>
          <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-surface__body tutorial-modal__body">
          <div className="tutorial-player">
            {src ? (
              <video
                ref={videoRef}
                className="tutorial-player__video"
                src={src}
                poster={poster ?? undefined}
                controls
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onTimeUpdate={(e) => setSec(e.currentTarget.currentTime)}
                onError={() => setFailed(true)}
              />
            ) : (
              <>
                <button type="button" className="tutorial-player__screen" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
                  <span className="tutorial-player__caption">{current ? current.label : 'Pathway Explorer tutorial'}</span>
                  <span className="tutorial-player__placeholder">Placeholder video</span>
                  {!playing && (
                    <span className="tutorial-player__big-play" aria-hidden="true">
                      <svg viewBox="0 0 68 48" width="68" height="48">
                        <rect width="68" height="48" rx="12" fill="#ff0000" />
                        <path d="M27 14l20 10-20 10z" fill="#fff" />
                      </svg>
                    </span>
                  )}
                </button>
                <div className="tutorial-player__controls">
                  <button type="button" className="tutorial-player__toggle" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
                    {playing ? '❚❚' : '▶'}
                  </button>
                  <span className="tutorial-player__time">
                    {formatClock(sec)} / {formatClock(durationSec)}
                  </span>
                  <div
                    className="tutorial-player__bar"
                    role="slider"
                    aria-label="Seek"
                    aria-valuemin={0}
                    aria-valuemax={durationSec}
                    aria-valuenow={Math.round(sec)}
                    tabIndex={0}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      seek(((e.clientX - r.left) / r.width) * durationSec, playing);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight') seek(sec + 5, playing);
                      if (e.key === 'ArrowLeft') seek(sec - 5, playing);
                    }}
                  >
                    <span className="tutorial-player__fill" style={{ width: `${(sec / durationSec) * 100}%` }} />
                    {chapters.map((c) => (
                      <span key={c.sec} className="tutorial-player__tick" style={{ left: `${(c.sec / durationSec) * 100}%` }} />
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {failed && src && (
            <p className="tutorial-player__error" role="alert">
              The video could not be played here. Try reloading the page, or{' '}
              <a href={src} target="_blank" rel="noreferrer">
                open the video in a new tab
              </a>
              .
            </p>
          )}

          <h3 className="tutorial-chapters__title">In this video</h3>
          <ol className="tutorial-chapters">
            {chapters.map((c) => (
              <li key={c.sec}>
                <button type="button" className={`tutorial-chapter${current?.sec === c.sec ? ' tutorial-chapter--active' : ''}`} onClick={() => seek(c.sec)}>
                  <span className="tutorial-chapter__time">{formatClock(c.sec)}</span>
                  <span className="tutorial-chapter__label">{c.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      <ModalDoneFooter onClose={onClose} />
</div>
    </div>
  );
}
