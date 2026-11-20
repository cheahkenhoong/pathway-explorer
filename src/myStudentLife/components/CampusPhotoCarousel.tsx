// =============================================================================
// CampusPhotoCarousel — the first page's hero when at least one university on the pathway has a campus photo in the database
// (data/campusImages.ts): one photo per university, in pathway order, swiped like the other carousels. The photo is the real
// campus, so it carries the university's name and the photographer credit the licence asks for.
// =============================================================================
import { useRef, useState } from 'react';
import type { CampusImage } from '../../data/campusImages';
import { UniLogo } from '../../ui/media/UniLogo';

export interface CampusPhoto {
  universityName: string;
  image: CampusImage;
}

export function CampusPhotoCarousel({ photos }: { photos: CampusPhoto[] }) {
  const [index, setIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  if (photos.length === 0) return null;

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    setIndex(Math.max(0, Math.min(photos.length - 1, Math.round(track.scrollLeft / track.clientWidth))));
  };
  const goTo = (i: number) => trackRef.current?.scrollTo({ left: i * trackRef.current.clientWidth, behavior: 'smooth' });

  const items = photos.map(({ universityName, image }) => (
    <figure key={universityName} className="student-life-campus-photo">
      <img
        src={image.url}
        alt={`${universityName} campus`}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        draggable={false}
        style={image.position ? { objectPosition: image.position } : undefined}
      />
      <figcaption className="student-life-campus-photo__name">
        <UniLogo name={universityName} size="sm" />
        <span>{universityName}</span>
      </figcaption>
      {image.credit && (
        <span className="student-life-campus-photo__credit" title={`Photo: ${image.credit} · ${image.license} · via Wikimedia Commons`}>
          Photo: {image.credit} · {image.license}
        </span>
      )}
    </figure>
  ));

  if (photos.length === 1) return <div className="student-life-media-slots">{items}</div>;

  return (
    <div className="student-life-carousel student-life-carousel--campus">
      <div className="student-life-carousel__track" ref={trackRef} onScroll={handleScroll}>
        {items.map((item, i) => (
          <div key={photos[i].universityName} className="student-life-carousel__item">
            {item}
          </div>
        ))}
      </div>
      <div className="student-life-carousel__dots">
        {photos.map((p, i) => (
          <button
            key={p.universityName}
            type="button"
            className={`student-life-carousel__dot${i === index ? ' student-life-carousel__dot--active' : ''}`}
            onClick={() => goTo(i)}
            aria-label={`Show ${p.universityName} campus (${i + 1} of ${photos.length})`}
          />
        ))}
      </div>
    </div>
  );
}
