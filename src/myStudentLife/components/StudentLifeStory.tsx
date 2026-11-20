// =============================================================================
// StudentLifeStory — the Life tab of the "Uni, Course, Life" pop-up
// (ui/graph/CourseDetailsButton.tsx). The swipeable, chapter-based story,
// followed straight on by the student-accommodation slides: one run of ten
// slides, no sub-tabs. All slides stay mounted at once (translated
// horizontally) so media-slot state and scroll position survive moving back
// and forth. The pop-up around it owns the overlay, the ✕ and Escape.
// =============================================================================
import { useEffect, useRef, useState } from 'react';
import type { AssembledPathway } from '../atoms/types';
import { MediaConfigProvider, useMediaConfig } from './mediaConfig';
import { AndThenScreen, ArrivingScreen, BecomingScreen, ChapterOneScreen, ColdOpenScreen, TheTurnScreen } from './Screens';
import { UgcStoryView } from './UgcStoryView';
import { ACCOMMODATION_LABELS, AccommodationMoveInScreen, AccommodationOnCampusScreen, AccommodationOverviewScreen, AccommodationRentingScreen } from './AccommodationScreens';
import type { AccommodationSection } from '../accommodation/types';
import { campusHeroImageFor } from '../../data/campusImages';
import type { CampusPhoto } from './CampusPhotoCarousel';

const CHAPTER_LABELS = ['Cold Open', 'Arriving', 'Chapter One', 'The Turn', 'Becoming', 'And Then'];
/** The story's chapters, then the accommodation slides, as one run. */
const SLIDE_LABELS = [...CHAPTER_LABELS, ...ACCOMMODATION_LABELS];
const SWIPE_THRESHOLD_PX = 60;
/** Taps and drags that start on these belong to them (a media carousel scrolls itself), not to the slide track. */
const INTERACTIVE = 'button, a, input, textarea, iframe, .student-life-media-slot';

function CopyMediaConfigButton() {
  const media = useMediaConfig();
  const [status, setStatus] = useState<'idle' | 'copied' | 'empty' | 'failed'>('idle');

  const handleCopy = async () => {
    const config = media.exportConfig();
    if (Object.keys(config).length === 0) {
      setStatus('empty');
      setTimeout(() => setStatus('idle'), 1500);
      return;
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
    setTimeout(() => setStatus('idle'), 1500);
  };

  return (
    <button type="button" className="student-life-modal__copy-config" onClick={handleCopy}>
      {status === 'copied' ? 'Copied!' : status === 'empty' ? 'Nothing to copy yet' : status === 'failed' ? "Couldn't copy — check clipboard permission" : 'Copy media config'}
    </button>
  );
}

export interface StudentLifeStoryProps {
  assembled: AssembledPathway;
  disciplineCode: string | null;
  /** The universities on the pathway with their simulated accommodation (see accommodation/forPathway.ts). */
  accommodation: AccommodationSection[];
}

function StudentLifeStoryInner({ assembled, disciplineCode, accommodation }: StudentLifeStoryProps) {
  const [slide, setSlide] = useState(0);
  // Set when a round UGC icon on the Cold Open screen is clicked: the story is replaced by that student's own story
  // until they back out (or tap any progress dot).
  const [ugcStoryId, setUgcStoryId] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);
  const dragStartX = useRef<number | null>(null);

  // The universities on the pathway that have a campus photo in the database, in pathway order.
  const campusPhotos = accommodation.flatMap<CampusPhoto>((s) => {
    const image = campusHeroImageFor(s.universityName);
    return image ? [{ universityName: s.universityName, image }] : [];
  });

  const last = SLIDE_LABELS.length - 1;
  const goTo = (index: number) => {
    setUgcStoryId(null);
    setSlide(Math.max(0, Math.min(last, index)));
  };

  // ← / → move between slides while the story is on show (not while reading a UGC story, where an arrow press would
  // otherwise both leave it and change slide in one go).
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (ugcStoryId) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      if (e.key === 'ArrowRight') setSlide((s) => Math.min(last, s + 1));
      if (e.key === 'ArrowLeft') setSlide((s) => Math.max(0, s - 1));
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [ugcStoryId, last]);

  const swipe = (delta: number) => {
    if (delta > SWIPE_THRESHOLD_PX) goTo(slide - 1);
    else if (delta < -SWIPE_THRESHOLD_PX) goTo(slide + 1);
  };

  return (
    <div className="student-life-story">
      {ugcStoryId && (
        <div className="student-life-modal__header student-life-modal__header--progress">
          {/* A UGC story can scroll well past its own opening, so its way back lives here, which never scrolls. */}
          <button type="button" className="student-life-modal__back" onClick={() => setUgcStoryId(null)}>
            ← Back to {assembled.coldOpen.institutionAtom?.name ?? 'your'} story
          </button>
        </div>
      )}

      {ugcStoryId ? (
        <UgcStoryView storyId={ugcStoryId} />
      ) : (
        <>
          <div
            className="student-life-modal__track-viewport"
            onTouchStart={(e) => {
              touchStartX.current = (e.target as HTMLElement).closest(INTERACTIVE) ? null : e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return;
              swipe(e.changedTouches[0].clientX - touchStartX.current);
              touchStartX.current = null;
            }}
            onMouseDown={(e) => {
              if (!(e.target as HTMLElement).closest(INTERACTIVE)) dragStartX.current = e.clientX;
            }}
            onMouseUp={(e) => {
              if (dragStartX.current === null) return;
              swipe(e.clientX - dragStartX.current);
              dragStartX.current = null;
            }}
          >
            <div className="student-life-modal__track" style={{ transform: `translateX(-${slide * 100}%)` }}>
              <ColdOpenScreen data={assembled.coldOpen} campusPhotos={campusPhotos} onOpenUgc={setUgcStoryId} />
              <ArrivingScreen data={assembled.arriving} realTalk={assembled.realTalk} />
              <ChapterOneScreen data={assembled.chapterOne} disciplineCode={disciplineCode} />
              <TheTurnScreen data={assembled.theTurn} disciplineCode={disciplineCode} />
              <BecomingScreen data={assembled.becoming} disciplineCode={disciplineCode} />
              <AndThenScreen data={assembled.andThen} disciplineCode={disciplineCode} />
              <AccommodationOverviewScreen sections={accommodation} />
              <AccommodationOnCampusScreen sections={accommodation} />
              <AccommodationRentingScreen sections={accommodation} />
              <AccommodationMoveInScreen sections={accommodation} />
            </div>
          </div>

          <div className="student-life-modal__slider-band">
            <span className="student-life-modal__slider-count" aria-hidden="true">
              Slide {slide + 1} of {SLIDE_LABELS.length}
            </span>
            <div className="student-life-modal__progress" role="tablist" aria-label="Slides">
              {SLIDE_LABELS.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={i === slide}
                  className={`student-life-modal__progress-dot${i === slide ? ' student-life-modal__progress-dot--active' : ''}${i < slide ? ' student-life-modal__progress-dot--passed' : ''}`}
                  onClick={() => goTo(i)}
                  title={label}
                  aria-label={`Slide ${i + 1}: ${label}`}
                />
              ))}
            </div>
          </div>

          <div className="student-life-modal__footer">
            <button type="button" className="student-life-modal__nav-btn" onClick={() => goTo(slide - 1)} disabled={slide === 0}>
              ← Back
            </button>
            <span className="student-life-modal__chapter-label">{SLIDE_LABELS[slide]}</span>
            <button type="button" className="student-life-modal__nav-btn" onClick={() => goTo(slide + 1)} disabled={slide === last}>
              Next →
            </button>
          </div>
        </>
      )}
      <CopyMediaConfigButton />
    </div>
  );
}

export function StudentLifeStory(props: StudentLifeStoryProps) {
  return (
    <MediaConfigProvider varietySeed={props.accommodation[props.accommodation.length - 1]?.key ?? ''}>
      <StudentLifeStoryInner {...props} />
    </MediaConfigProvider>
  );
}
