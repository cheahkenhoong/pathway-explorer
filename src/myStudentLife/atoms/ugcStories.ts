// =============================================================================
// UGC STORY STUB DATA
// =============================================================================
// The round icons at the bottom of the Cold Open screen, per explicit user
// request — each opens a personal-story takeover ("what real students who
// went through this FOS at this uni are posting"). Every author/quote/story
// body below is invented filler for this prototype, not sourced from any
// real student — same "throwaway stub, replace before this reaches a
// student" convention as atoms/institutions.ts and atoms/places.ts. The
// category list itself (day-in-the-life / study tips / campus life / first
// internship) is fixed rather than per-FOS or per-institution — there's no
// real UGC pipeline to key it off yet, so genericity here is honest rather
// than a shortcut.
// =============================================================================

export interface UgcStory {
  id: string;
  icon: string;
  label: string;
  /** Shown under the round icon on the Cold Open row — a first name (or first name + initial),
   * short enough to fit a single line under a 54px circle. These are "story sliders" per student,
   * Instagram-Stories style, so the name goes under the avatar, not the content category. */
  authorShortName: string;
  authorName: string;
  storyTitle: string;
  storyBody: string;
  mediaSlots: { label: string }[];
}

export const ugcStories: UgcStory[] = [
  {
    id: 'day-in-my-life',
    icon: '🌤️',
    label: 'A Day in My Life',
    authorShortName: 'Aiman',
    authorName: 'Aiman, 2nd year',
    storyTitle: 'A Day in My Life',
    storyBody:
      "7am lectures are rougher than anyone warns you. By second semester I'd found my rhythm — library before 9, lab in the afternoon, futsal with coursemates most evenings. The photos everyone posts are the highlight reel; most days are just this loop, and honestly that's fine.",
    mediaSlots: [{ label: 'PHOTO: campus in the morning, before it gets busy' }, { label: 'VIDEO: a normal Tuesday, condensed' }],
  },
  {
    id: 'study-tips',
    icon: '📚',
    label: 'Study Tips',
    authorShortName: 'Wei Ling',
    authorName: 'Wei Ling, 3rd year',
    storyTitle: "What I Wish I'd Known About Studying Here",
    storyBody:
      'Past-year papers matter more than the textbook for most modules — ask seniors for them early. Group study rooms book out fast during exam season, so reserve one the moment the system opens. And office hours are criminally underused; lecturers remember the students who actually show up.',
    mediaSlots: [{ label: 'PHOTO: a group study session, not staged' }],
  },
  {
    id: 'campus-life',
    icon: '🏫',
    label: 'Campus Life',
    authorShortName: 'Danial',
    authorName: 'Danial, 1st year',
    storyTitle: 'Finding My People',
    storyBody:
      "I joined three societies in week one and dropped two by week three — that's normal, not a failure. The one that stuck became my actual social life here. If you're worried about making friends, the society fair matters more than orientation week does.",
    mediaSlots: [{ label: 'PHOTO: a society event, mid-activity not posed' }, { label: 'VIDEO: move-in day nerves' }],
  },
  {
    id: 'first-internship',
    icon: '💼',
    label: 'Landing My First Internship',
    authorShortName: 'Priya',
    authorName: 'Priya, 4th year',
    storyTitle: 'How I Landed My First Internship',
    storyBody:
      "Career fair conversations felt pointless until the third one — that's when I actually got a callback. I applied to nineteen places and heard back from two. The rejection rate is brutal and nobody warns you about that part; the acceptance rate doesn't need to be high, it just needs to be one.",
    mediaSlots: [{ label: 'PHOTO: first day badge/lanyard — the cliché but real one' }],
  },
];
