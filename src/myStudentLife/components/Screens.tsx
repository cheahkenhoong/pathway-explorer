// =============================================================================
// The six "My Student Life" screens. Kept in one file — each is small and
// they're only ever rendered together, in order, by StudentLifeStory.tsx.
//
// Social-app-style layout (per explicit user request, modelled on Instagram/
// Red Note): every beat puts its media at the TOP (a carousel when an atom
// has more than one mediaSlot — see MediaSlotCarousel) and its title/text
// below, rather than the old "text first, media appended after" order. The
// flow (sub-headers, paragraphs, real talk) is unchanged — only where the
// media sits within each beat changed.
// =============================================================================
import { MediaSlotCarousel } from './MediaSlotCarousel';
import { CampusPhotoCarousel } from './CampusPhotoCarousel';
import type { CampusPhoto } from './CampusPhotoCarousel';
import { RealTalkToggle } from './RealTalkToggle';
import { ShareMenu } from '../../ui/layout/ShareMenu';
import { ugcStories } from '../atoms/ugcStories';
import { UniLogo } from '../../ui/media/UniLogo';
import type {
  AndThenScreen as AndThenScreenData,
  ArrivingScreen as ArrivingScreenData,
  BecomingScreen as BecomingScreenData,
  ChapterBeat,
  ChapterOneScreen as ChapterOneScreenData,
  ColdOpenScreen as ColdOpenScreenData,
  PathwayStage,
  StudyStop,
  TheTurnScreen as TheTurnScreenData,
  TransitionAtom,
} from '../atoms/types';

const LEVEL_LABEL: Record<PathwayStage['level'], string> = { preU: 'Foundation', diploma: 'Diploma', degree: 'Degree' };

/** "Foundation + Degree · 4 years · 2026–2030", for one stop. */
function stopSummary(stop: StudyStop): string {
  const levels = [...new Set(stop.levels)].map((l) => LEVEL_LABEL[l]).join(' + ');
  const years = `${stop.years} ${stop.years === 1 ? 'year' : 'years'}`;
  return `${levels} · ${years} · ${stop.startYear}–${stop.startYear + stop.years}`;
}

function DisciplineBeat({ beat, atomId }: { beat: ChapterBeat | undefined; atomId: string }) {
  if (!beat) return null;
  return (
    <div className="student-life-beat">
      {beat.mediaSlots && beat.mediaSlots.length > 0 && (
        <div className="student-life-beat__media">
          <MediaSlotCarousel atomId={atomId} slots={beat.mediaSlots} />
        </div>
      )}
      <div className="student-life-beat__body">
        <h3 className="student-life-beat__title">{beat.title}</h3>
        {beat.body.split('\n\n').map((para, i) => (
          <p key={i} className="student-life-beat__para">
            {para}
          </p>
        ))}
      </div>
    </div>
  );
}

/** A real, deliberate UI element for "this specific atom is unverified" — the honesty signal a
 * `// VERIFY` code comment carries in the source files, surfaced properly here instead of leaking
 * as literal "// VERIFY" text if it were baked into a field's own string value. */
function ConfidenceNote({ confidence }: { confidence: 'high' | 'medium' | 'low' }) {
  if (confidence === 'high') return null;
  return (
    <p className="student-life-confidence-note">
      {confidence === 'low' ? 'Not yet verified — treat the details below as a rough sketch.' : 'Partially verified — some details below may be out of date.'}
    </p>
  );
}

function TransitionBeat({ transition }: { transition: TransitionAtom | null | undefined }) {
  if (!transition) return null;
  const atomId = transition.id ?? transition.label;
  return (
    <div className="student-life-beat">
      {transition.mediaSlots && transition.mediaSlots.length > 0 && (
        <div className="student-life-beat__media">
          <MediaSlotCarousel atomId={atomId} slots={transition.mediaSlots} />
        </div>
      )}
      <div className="student-life-beat__body">
        <h3 className="student-life-beat__title">{transition.label}</h3>
        {transition.body.split('\n\n').map((para, i) => (
          <p key={i} className="student-life-beat__para">
            {para}
          </p>
        ))}
        <RealTalkToggle lines={transition.realTalk} />
      </div>
    </div>
  );
}

/** The Cold Open — redesigned to read like a social app's own profile/post opener (per explicit
 * user request): hero media (carousel-capable, see MediaSlotCarousel) full-bleed at the top, then
 * a big inspirational title ("Your journey to becoming a ... expert starts here with ..."), the
 * original calendar-anchored facts demoted to supporting caption text below it, and a row of
 * round "Stories"-style icons at the bottom opening a UGC personal-story takeover (see
 * UgcStoryView.tsx / StudentLifeStory.tsx's ugcStoryId state) — clicking one hands off via
 * onOpenUgc rather than owning that navigation itself, since the takeover replaces the whole
 * modal body, not just this screen.
 *
 * When a university on the pathway has a campus photo in the database, the hero shows those photos (one per university, in
 * pathway order) instead of the placeholder.
 *
 * The hero placeholder always shows otherwise, per explicit user request — every first page gets a photo/
 * video box up top, not just pathways with a mapped institution atom. When there's a real
 * institution (and it has authored mediaSlots), those are what's shown/shared with the Arriving
 * screen as before; otherwise it falls back to one generic placeholder slot under a fixed atomId,
 * scoped to this modal session only (each "My Student Life" open gets a fresh MediaConfigProvider
 * — see StudentLifeStory.tsx — so reusing this id across different students' sparse pathways
 * never collides). */
export function ColdOpenScreen({ data, campusPhotos, onOpenUgc }: { data: ColdOpenScreenData; campusPhotos: CampusPhoto[]; onOpenUgc: (storyId: string) => void }) {
  const heroAtomId = data.institutionAtom?.id ?? 'cold-open-hero';
  const heroSlots = data.institutionAtom?.mediaSlots.length ? data.institutionAtom.mediaSlots : [{ label: 'PHOTO or VIDEO: your future campus' }];
  return (
    <section className="student-life-screen student-life-screen--cold-open">
      <div className="student-life-cold-open__hero">
        {campusPhotos.length > 0 ? <CampusPhotoCarousel photos={campusPhotos} /> : <MediaSlotCarousel atomId={heroAtomId} slots={heroSlots} />}
      </div>
      <div className="student-life-cold-open__body">
        <div className="student-life-cold-open__title-row">
          <h1 className="student-life-cold-open__title">{data.title}</h1>
          <ShareMenu variant="inline" shareLabel="student life story" triggerTitle="Share your student life story" />
        </div>
        {data.stops.length > 1 && (
          <ol className="student-life-stops" aria-label="Your universities, in order">
            {data.stops.map((stop, i) => (
              <li key={`${stop.institutionAtom.id}-${i}`} className="student-life-stops__item">
                <UniLogo name={stop.institutionAtom.name} size="lg" reserveSpace />
                <span className="student-life-stops__text">
                  <span className="student-life-stops__name">{stop.institutionAtom.name}</span>
                  <span className="student-life-stops__meta">{stopSummary(stop)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <div className="student-life-cold-open__caption">
          {data.lines.map((line, i) => (
            <p key={i} className="student-life-cold-open__line">
              {line}
            </p>
          ))}
        </div>
      </div>
      {/* At the bottom of the first page: the alumni stories, under their own header. */}
      <div className="student-life-ugc-section">
        <h2 className="student-life-ugc-section__title">See videos from Alumni</h2>
        <div className="student-life-ugc-row">
          {ugcStories.map((story) => (
            <button
              key={story.id}
              type="button"
              className="student-life-ugc-icon"
              onClick={() => onOpenUgc(story.id)}
              title={`${story.authorShortName} — ${story.label}`}
            >
              <span className="student-life-ugc-icon__circle" aria-hidden="true">
                {story.icon}
              </span>
              <span className="student-life-ugc-icon__label">{story.authorShortName}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ArrivingScreen({ data, realTalk }: { data: ArrivingScreenData; realTalk: string[] }) {
  const { transitionAtom, preUAtom } = data;
  return (
    <section className="student-life-screen">
      <h2 className="student-life-screen__heading">Arriving</h2>

      {preUAtom && (
        <div className="student-life-beat">
          {preUAtom.mediaSlots && preUAtom.mediaSlots.length > 0 && (
            <div className="student-life-beat__media">
              <MediaSlotCarousel atomId={preUAtom.id ?? preUAtom.label} slots={preUAtom.mediaSlots} />
            </div>
          )}
          <div className="student-life-beat__body">
            <h3 className="student-life-beat__title">
              {preUAtom.label} · {preUAtom.duration}
            </h3>
            {preUAtom.body.split('\n\n').map((para, i) => (
              <p key={i} className="student-life-beat__para">
                {para}
              </p>
            ))}
          </div>
        </div>
      )}

      {data.stops.map((stop, i) => {
        const { institutionAtom: inst, placeAtom: place } = stop;
        // Two stops in the same city share the one description of it.
        const showPlace = place && !data.stops.slice(0, i).some((s) => s.placeAtom?.id === place.id);
        return (
          <div key={`${inst.id}-${i}`} className="student-life-arrival-stop">
            {data.stops.length > 1 && (
              <p className="student-life-arrival-stop__label">
                <span className="student-life-arrival-stop__number">{i + 1}</span>
                Stop {i + 1} of {data.stops.length} · {stopSummary(stop)}
              </p>
            )}
            <div className="student-life-beat">
              {inst.mediaSlots.length > 0 && (
                <div className="student-life-beat__media">
                  <MediaSlotCarousel atomId={inst.id} slots={inst.mediaSlots} />
                </div>
              )}
              <div className="student-life-beat__body">
                <h3 className="student-life-beat__title student-life-beat__title--with-logo">
                  <UniLogo name={inst.name} size="sm" />
                  <span>{inst.name}</span>
                </h3>
                <ConfidenceNote confidence={inst.confidence} />
                <p className="student-life-beat__para">{inst.campusFeel}</p>
                <p className="student-life-beat__para">{inst.whoStudiesHere}</p>
              </div>
            </div>
            {showPlace && (
              <div className="student-life-beat">
                {place.mediaSlots.length > 0 && (
                  <div className="student-life-beat__media">
                    <MediaSlotCarousel atomId={place.id} slots={place.mediaSlots} />
                  </div>
                )}
                <div className="student-life-beat__body">
                  <h3 className="student-life-beat__title">
                    {place.city}, {place.country}
                  </h3>
                  <ConfidenceNote confidence={place.confidence} />
                  <p className="student-life-beat__para">{place.feel}</p>
                  <p className="student-life-beat__para">{place.food}</p>
                  <p className="student-life-beat__para">{place.weather}</p>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <TransitionBeat transition={transitionAtom} />
      <RealTalkToggle lines={realTalk} />
    </section>
  );
}

export function ChapterOneScreen({ data, disciplineCode }: { data: ChapterOneScreenData; disciplineCode: string | null }) {
  return (
    <section className="student-life-screen">
      <h2 className="student-life-screen__heading">Chapter One</h2>
      {data.coverage.level !== 'full' && data.coverage.note && <p className="student-life-coverage-note">{data.coverage.note}</p>}
      <DisciplineBeat beat={data.disciplineBeat} atomId={`${disciplineCode ?? 'unknown'}:chapterOne`} />
    </section>
  );
}

export function TheTurnScreen({ data, disciplineCode }: { data: TheTurnScreenData; disciplineCode: string | null }) {
  return (
    <section className="student-life-screen student-life-screen--the-turn">
      <h2 className="student-life-screen__heading">The Turn</h2>
      <DisciplineBeat beat={data.disciplineBeat} atomId={`${disciplineCode ?? 'unknown'}:theTurn`} />
      <TransitionBeat transition={data.transitionAtom} />
    </section>
  );
}

export function BecomingScreen({ data, disciplineCode }: { data: BecomingScreenData; disciplineCode: string | null }) {
  return (
    <section className="student-life-screen">
      <h2 className="student-life-screen__heading">Becoming</h2>
      <DisciplineBeat beat={data.disciplineBeat} atomId={`${disciplineCode ?? 'unknown'}:becoming`} />
      <TransitionBeat transition={data.transitionAtom} />
    </section>
  );
}

export function AndThenScreen({ data, disciplineCode }: { data: AndThenScreenData; disciplineCode: string | null }) {
  return (
    <section className="student-life-screen">
      <h2 className="student-life-screen__heading">And Then</h2>
      <DisciplineBeat beat={data.disciplineBeat} atomId={`${disciplineCode ?? 'unknown'}:andThen`} />
      <TransitionBeat transition={data.transitionAtom} />
      {data.openDoors.length > 0 && (
        <div className="student-life-escalator">
          {data.openDoors.map((door, i) => (
            <p key={i} className="student-life-escalator__line">
              {door.line}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
