import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { campusGalleryFor } from '../../data/campusImages';
import type { CampusGalleryPhoto } from '../../data/campusImages';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

/** Larger view of one gallery photo, with left / right arrows (and the arrow keys) to move through the rest. */
function GalleryViewer({ photos, startIndex, onClose }: { photos: CampusGalleryPhoto[]; startIndex: number; onClose: () => void }) {
  const [index, setIndex] = useState(startIndex);
  const step = (by: number) => setIndex((i) => (i + by + photos.length) % photos.length);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Only close this viewer, not the pop-up behind it.
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- step only uses the setter and photos.length
  }, [onClose, photos.length]);

  const photo = photos[index];
  return createPortal(
    <div
      className="campus-viewer"
      role="dialog"
      aria-modal="true"
      aria-label="Campus gallery"
      {...WALL_GARDEN_EXEMPT_PROPS}
      onClick={(e) => {
        // The click must not reach the pop-up this is opened from (React events bubble through portals).
        e.stopPropagation();
        onClose();
      }}
    >
      <figure className="campus-viewer__figure" onClick={(e) => e.stopPropagation()}>
        <img src={photo.url} alt={photo.caption} decoding="async" referrerPolicy="no-referrer" />
        <figcaption className="campus-viewer__caption">
          <span>{photo.caption}</span>
          <span className="campus-viewer__count">
            {index + 1} / {photos.length}
          </span>
        </figcaption>
        {photo.credit && (
          <span className="campus-viewer__credit">
            Photo: {photo.credit} · {photo.license}
          </span>
        )}
      </figure>
      <button type="button" className="campus-viewer__close" onClick={onClose} aria-label="Close gallery">
        ✕
      </button>
      <button
        type="button"
        className="campus-viewer__arrow campus-viewer__arrow--prev"
        onClick={(e) => {
          e.stopPropagation();
          step(-1);
        }}
        aria-label="Previous photo"
      >
        ‹
      </button>
      <button
        type="button"
        className="campus-viewer__arrow campus-viewer__arrow--next"
        onClick={(e) => {
          e.stopPropagation();
          step(1);
        }}
        aria-label="Next photo"
      >
        ›
      </button>
    </div>,
    document.body,
  );
}

/** Photos shown at a time; any more go on the next page. */
export const GALLERY_PAGE_SIZE = 6;

/** The Campus Gallery in a university's details: its campus and facility photos, six to a page with Previous / Next to move between
 * pages, each photo opening a larger view to flip through. A university with no photos of its own yet keeps the three placeholder
 * tiles. */
export function CampusGallery({ universityName }: { universityName: string | null }) {
  const photos = campusGalleryFor(universityName);
  const [open, setOpen] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(photos.length / GALLERY_PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const first = current * GALLERY_PAGE_SIZE;

  if (photos.length === 0) {
    return (
      <div className="programme-info-modal__photo-grid">
        <span className="programme-info-modal__photo">📷 Main Campus</span>
        <span className="programme-info-modal__photo">📷 Library</span>
        <span className="programme-info-modal__photo">📷 Student Hub</span>
      </div>
    );
  }

  return (
    <>
      <div className="campus-gallery">
        {photos.slice(first, first + GALLERY_PAGE_SIZE).map((photo, k) => (
          <button key={photo.url} type="button" className="campus-gallery__tile" onClick={() => setOpen(first + k)} title={photo.caption}>
            <img src={photo.url} alt={photo.caption} loading="lazy" decoding="async" referrerPolicy="no-referrer" style={photo.position ? { objectPosition: photo.position } : undefined} />
            <span className="campus-gallery__caption">{photo.caption}</span>
          </button>
        ))}
        {pageCount > 1 &&
          // Keep a short last page the same height as a full one, so Previous / Next stay where they are.
          Array.from({ length: Math.max(0, first + GALLERY_PAGE_SIZE - photos.length) }, (_, i) => (
            <span key={`pad-${i}`} className="campus-gallery__tile campus-gallery__tile--empty" aria-hidden="true" />
          ))}
      </div>
      {pageCount > 1 && (
        <nav className="campus-gallery__pager" aria-label="Campus Gallery pages">
          <button type="button" className="campus-gallery__page-btn" onClick={() => setPage(current - 1)} disabled={current === 0} aria-label="Previous photos">
            <span aria-hidden="true">‹</span> Previous
          </button>
          <span className="campus-gallery__page-status">
            <span className="campus-gallery__page-text">
              Photos {first + 1}–{Math.min(first + GALLERY_PAGE_SIZE, photos.length)} of {photos.length}
            </span>
            <span className="campus-gallery__page-dots" aria-hidden="true">
              {Array.from({ length: pageCount }, (_, i) => (
                <span key={i} className={`campus-gallery__page-dot${i === current ? ' campus-gallery__page-dot--active' : ''}`} />
              ))}
            </span>
          </span>
          <button type="button" className="campus-gallery__page-btn" onClick={() => setPage(current + 1)} disabled={current === pageCount - 1} aria-label="Next photos">
            Next <span aria-hidden="true">›</span>
          </button>
        </nav>
      )}
      {open !== null && <GalleryViewer photos={photos} startIndex={open} onClose={() => setOpen(null)} />}
    </>
  );
}
