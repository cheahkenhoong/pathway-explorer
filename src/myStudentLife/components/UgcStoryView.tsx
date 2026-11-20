// =============================================================================
// UgcStoryView — the personal-story takeover opened from a round icon on the
// Cold Open screen. Replaces the modal's whole track+footer while shown (see
// StudentLifeStory.tsx). The actual "back" control lives in the modal's own
// header (always visible, never scrolls away) rather than here — a button
// embedded in this scrolling body would scroll out of reach on a longer
// story, which defeats the point of having one at all.
// =============================================================================
import { MediaSlotCarousel } from './MediaSlotCarousel';
import { ugcStories } from '../atoms/ugcStories';

interface UgcStoryViewProps {
  storyId: string;
}

export function UgcStoryView({ storyId }: UgcStoryViewProps) {
  const story = ugcStories.find((s) => s.id === storyId);
  if (!story) return null;

  return (
    <div className="student-life-ugc-view">
      <div className="student-life-ugc-view__media">
        <MediaSlotCarousel atomId={`ugc:${story.id}`} slots={story.mediaSlots} />
      </div>
      <div className="student-life-ugc-view__body">
        <span className="student-life-ugc-view__badge">
          {story.icon} {story.label}
        </span>
        <h2 className="student-life-ugc-view__title">{story.storyTitle}</h2>
        <p className="student-life-ugc-view__author">— {story.authorName}</p>
        <p className="student-life-ugc-view__text">{story.storyBody}</p>
        <p className="student-life-ugc-view__disclaimer">Example student story for this prototype — not a real submission yet.</p>
      </div>
    </div>
  );
}
