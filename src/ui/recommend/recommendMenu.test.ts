import { describe, expect, it } from 'vitest';
import { RECOMMEND_CATEGORIES, categoryFor } from './recommendMenu';
import { topFieldListById } from '../../data/topLists';
import { showcaseById } from '../../data/uniShowcases';
import { TRANSFER_CATEGORIES } from '../../graph/transferPathways';

/** Mirrors the screen dispatch in RecommendedPathwaysModal.tsx. */
function opensAScreen(screen: string): boolean {
  if (screen === 'fos-browse' || screen === 'qs-subject' || screen === 'qs:MY' || screen === 'qs:UK' || screen === 'qs:AU') return true;
  if (screen.startsWith('top:')) return topFieldListById(screen.slice(4)) !== undefined;
  if (screen.startsWith('showcase:')) return showcaseById(screen.slice(9)) !== undefined;
  return TRANSFER_CATEGORIES.some((c) => c.key === screen);
}

describe('recommendations menu', () => {
  it('has the six agreed categories in order', () => {
    expect(RECOMMEND_CATEGORIES.map((c) => c.key)).toEqual(['fos', 'guaranteed', 'foreign-award', 'precedent', 'showcase', 'ranking']);
  });

  it('every option opens a screen, and each screen belongs to exactly one category', () => {
    const screens = RECOMMEND_CATEGORIES.flatMap((c) => c.options.map((o) => o.screen));
    for (const screen of screens) {
      expect(opensAScreen(screen), screen).toBe(true);
      expect(categoryFor(screen)).toBeDefined();
    }
    expect(new Set(screens).size).toBe(screens.length);
  });

  it('lists the five Top 10 field lists, the seven showcases and the four ranking screens', () => {
    const count = (key: string) => RECOMMEND_CATEGORIES.find((c) => c.key === key)!.options.length;
    expect(count('fos')).toBe(6);
    expect(count('showcase')).toBe(7);
    expect(count('ranking')).toBe(4);
  });
});
