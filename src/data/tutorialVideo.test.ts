import { describe, expect, it } from 'vitest';
import { TUTORIAL_VIDEO, chapterAt, formatClock } from './tutorialVideo';

describe('tutorial video helpers', () => {
  it('formats seconds as m:ss', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(12)).toBe('0:12');
    expect(formatClock(80)).toBe('1:20');
    expect(formatClock(-3)).toBe('0:00');
  });

  it('finds the chapter playing at a given time', () => {
    const { chapters } = TUTORIAL_VIDEO;
    expect(chapterAt(chapters, 0)?.label).toBe('What is Pathway Explorer');
    expect(chapterAt(chapters, 18)?.label).toBe('What is Pathway Explorer');
    expect(chapterAt(chapters, 19)?.label).toBe('Start building your pathway');
    expect(chapterAt(chapters, 131)?.label).toBe('Filling in your details');
    expect(chapterAt(chapters, 206)?.label).toBe('Filling in your details');
    expect(chapterAt(chapters, 207)?.label).toBe('Create multiple pathways');
    expect(chapterAt(chapters, 280)?.label).toBe('Benefits of applying with Uni Enrol');
    expect(chapterAt(chapters, 320)?.label).toBe('Bonus: on your phone');
    expect(chapterAt(chapters, -1)).toBeNull();
  });

  it('lists the ten requested chapters in order, then the phone bonus, starting at the very beginning and all inside the video', () => {
    const { chapters, durationSec } = TUTORIAL_VIDEO;
    expect(chapters.map((c) => c.label)).toEqual([
      'What is Pathway Explorer',
      'Start building your pathway',
      'Filling in your details',
      'Create multiple pathways',
      'Save your pathways',
      'Compare your pathways',
      'Uni, Course, Life and costs',
      'How to ask your counsellors questions',
      'How to apply',
      'Benefits of applying with Uni Enrol',
      'Bonus: on your phone',
    ]);
    expect(chapters[0].sec).toBe(0);
    expect(chapters.map((c) => c.sec)).toEqual([...chapters.map((c) => c.sec)].sort((a, b) => a - b));
    expect(chapters.every((c) => c.sec < durationSec)).toBe(true);
  });
});
