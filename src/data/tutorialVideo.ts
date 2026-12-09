/**
 * The "Tutorial: How To Use" video: a narrated walkthrough of Pathway Explorer made from screenshots of the app
 * (public/tutorial/pathway-explorer-tutorial.mp4, 5:31, computer voice-over with captions). Each chapter jumps to its
 * timestamp, taken from the narration track. If the video is re-recorded, update `durationSec` and the chapter times.
 * Set `src` to null to fall back to the simulated placeholder player.
 */
export interface TutorialChapter {
  label: string;
  /** Start time in seconds. */
  sec: number;
}

export const TUTORIAL_VIDEO: { title: string; durationSec: number; src: string | null; poster: string | null; chapters: TutorialChapter[] } = {
  title: 'How To Use',
  durationSec: 331,
  // The ?v= number changes whenever the file is replaced: browsers cache video by address, and a half-cached older
  // copy mixed with the new file is what makes playback break. Bump it with every re-record.
  src: '/tutorial/pathway-explorer-tutorial.mp4?v=9',
  poster: '/tutorial/poster.jpg?v=9',
  chapters: [
    { label: 'What is Pathway Explorer', sec: 0 },
    { label: 'Start building your pathway', sec: 19 },
    { label: 'Filling in your details', sec: 131 },
    { label: 'Create multiple pathways', sec: 207 },
    { label: 'Save your pathways', sec: 216 },
    { label: 'Compare your pathways', sec: 228 },
    { label: 'Uni, Course, Life and costs', sec: 236 },
    { label: 'How to ask your counsellors questions', sec: 263 },
    { label: 'How to apply', sec: 270 },
    { label: 'Benefits of applying with Uni Enrol', sec: 280 },
    { label: 'Bonus: on your phone', sec: 297 },
  ],
};

/** m:ss, e.g. 80 → "1:20". */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The chapter that is playing at `sec` (the last one that has started), or null before the first. */
export function chapterAt(chapters: readonly TutorialChapter[], sec: number): TutorialChapter | null {
  let current: TutorialChapter | null = null;
  for (const c of chapters) if (c.sec <= sec) current = c;
  return current;
}
