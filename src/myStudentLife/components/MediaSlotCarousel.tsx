// =============================================================================
// MediaSlotCarousel — renders an atom's mediaSlots[] as a swipeable,
// Instagram-style carousel (snap-scroll + dot indicators) when there's more
// than one; a single slot renders directly with no carousel chrome. Per
// explicit user request: "even within each content slide... there can be a
// carousel of pictures/videos within one content slide."
// =============================================================================
import { useRef, useState } from 'react';
import { MediaSlot } from './MediaSlot';

interface MediaSlotCarouselProps {
  atomId: string;
  slots: { label: string }[];
}

/** Only image placeholders are shown: a "VIDEO:" slot is dropped when the beat also has a photo slot, and becomes a photo slot
 * when it is the beat's only one (so the beat still has somewhere for an image). */
export function imageOnlySlots(slots: { label: string }[]): { label: string }[] {
  const isVideo = (label: string) => /^VIDEO\b/i.test(label);
  const photos = slots.filter((s) => !isVideo(s.label)).map((s) => ({ ...s, label: s.label.replace(/^PHOTO or VIDEO:/i, 'PHOTO:') }));
  if (photos.length > 0 || slots.length === 0) return photos;
  return [{ label: slots[0].label.replace(/^VIDEO:/i, 'PHOTO:') }];
}

export function MediaSlotCarousel({ atomId, slots: allSlots }: MediaSlotCarouselProps) {
  const slots = imageOnlySlots(allSlots);
  const [index, setIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);

  if (slots.length === 0) return null;

  if (slots.length === 1) {
    return (
      <div className="student-life-media-slots">
        <MediaSlot atomId={atomId} slotIndex={0} label={slots[0].label} />
      </div>
    );
  }

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const i = Math.round(track.scrollLeft / track.clientWidth);
    setIndex(Math.max(0, Math.min(slots.length - 1, i)));
  };

  const goTo = (i: number) => {
    trackRef.current?.scrollTo({ left: i * trackRef.current.clientWidth, behavior: 'smooth' });
  };

  return (
    <div className="student-life-carousel">
      <div className="student-life-carousel__track" ref={trackRef} onScroll={handleScroll}>
        {slots.map((slot, i) => (
          <div key={i} className="student-life-carousel__item">
            <MediaSlot atomId={atomId} slotIndex={i} label={slot.label} />
          </div>
        ))}
      </div>
      <div className="student-life-carousel__dots">
        {slots.map((_, i) => (
          <button
            key={i}
            type="button"
            className={`student-life-carousel__dot${i === index ? ' student-life-carousel__dot--active' : ''}`}
            onClick={() => goTo(i)}
            aria-label={`Go to media ${i + 1} of ${slots.length}`}
          />
        ))}
      </div>
    </div>
  );
}
