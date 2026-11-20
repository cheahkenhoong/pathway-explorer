import { useEffect, useRef, useState } from 'react';
import { campusCardImagesFor } from '../../data/campusImages';

const INFO = (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8v.01" />
  </svg>
);

/**
 * The top of a mobile stage card: the campus photo (several, once a university is chosen: arrows, dots and a swipe flip
 * between them, as on desktop), the country / level tags, the status pill and the university name. Tapping the photo opens
 * the card's Uni + Course Info, which a small "Tap for Uni + Course Info" cue says.
 */
export function MobileCardBanner({
  institutionName,
  chosen,
  country,
  level,
  pill,
  onOpen,
}: {
  institutionName: string | null;
  chosen: boolean;
  country: string;
  level: string;
  pill: { text: string; tone: string };
  onOpen: () => void;
}) {
  const images = chosen ? campusCardImagesFor(institutionName) : [];
  const [index, setIndex] = useState(0);
  const [indexFor, setIndexFor] = useState(institutionName);
  if (indexFor !== institutionName) {
    // A different university was chosen on this card: start again from its first photo.
    setIndexFor(institutionName);
    setIndex(0);
  }
  const urls = images.map((c) => c.url).join('|');
  useEffect(() => {
    if (urls === '') return;
    for (const url of urls.split('|').slice(1)) new Image().src = url;
  }, [urls]);

  const campus = images.length > 0 ? images[Math.min(index, images.length - 1)] : null;
  const step = (by: number) => setIndex((i) => (i + by + images.length) % images.length);

  // Swipe sideways to flip photos; a swipe must not also count as a tap on the photo.
  const touchX = useRef<number | null>(null);
  const swipedAt = useRef(0);
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current === null || images.length < 2) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 40) {
      swipedAt.current = Date.now();
      step(dx < 0 ? 1 : -1);
    }
  };

  return (
    <div
      className={`m-card__banner${chosen ? '' : ' m-card__banner--pending'}`}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
      }}
      onTouchEnd={onTouchEnd}
    >
      {campus && (
        <img
          className="m-card__photo"
          src={campus.url}
          alt={`${institutionName} campus`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          style={campus.position ? { objectPosition: campus.position } : undefined}
        />
      )}
      {campus && <div className="m-card__shade" aria-hidden="true" />}
      {chosen && (
        <button
          type="button"
          className="m-card__open"
          aria-label="See Uni + Course Info"
          onClick={() => {
            if (Date.now() - swipedAt.current > 350) onOpen();
          }}
        />
      )}
      <div className="m-card__tags">
        <span className="m-tag m-tag--light">{country}</span>
        <span className="m-tag m-tag--dark">{level}</span>
      </div>
      <span className={`m-pill m-pill--${pill.tone}`}>{pill.text}</span>
      {campus && images.length > 1 && (
        <>
          <button type="button" className="m-card__arrow m-card__arrow--prev" aria-label="Previous campus photo" onClick={() => step(-1)}>
            ‹
          </button>
          <button type="button" className="m-card__arrow m-card__arrow--next" aria-label="Next campus photo" onClick={() => step(1)}>
            ›
          </button>
          <span className="m-card__dots" aria-hidden="true">
            {images.map((_, i) => (
              <span key={i} className={`m-card__dot${i === index ? ' m-card__dot--on' : ''}`} />
            ))}
          </span>
        </>
      )}
      <div className="m-card__uni">{chosen ? (institutionName ?? 'University chosen') : 'University not chosen yet'}</div>
      {chosen && (
        <span className="m-card__cue" aria-hidden="true">
          {INFO} Tap for Uni + Course Info <span>›</span>
        </span>
      )}
    </div>
  );
}
