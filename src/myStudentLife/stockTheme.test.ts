import { describe, expect, it } from 'vitest';
import { stockThemeFor } from './stockTheme';

describe('stockThemeFor', () => {
  it('matches placeholder labels to a theme', () => {
    expect(stockThemeFor('PHOTO: the training kitchen mid-service', 'x')).toBe('kitchen');
    expect(stockThemeFor('PHOTO: the dispensing lab', 'x')).toBe('lab');
    expect(stockThemeFor('PHOTO: the local food scene, not the campus', 'x')).toBe('food');
    expect(stockThemeFor('PHOTO: a group study session, not staged', 'x')).toBe('group-study');
    expect(stockThemeFor('PHOTO: Malaysian student on their first British winter', 'x')).toBe('winter');
    expect(stockThemeFor('PHOTO: your future campus', 'x')).toBe('campus');
  });

  it('uses the accommodation slide and country for accommodation slots', () => {
    expect(stockThemeFor('PHOTO: …', 'accom:k:halls:UK')).toBe('halls-uk');
    expect(stockThemeFor('PHOTO: …', 'accom:k:halls:MY')).toBe('halls-my');
    expect(stockThemeFor('PHOTO: …', 'accom:k:renting:AU')).toBe('street-au');
    expect(stockThemeFor('PHOTO: …', 'accom:k:renting:MY')).toBe('street-my');
    expect(stockThemeFor('PHOTO: …', 'accom:k:overview:UK')).toBe('room');
  });
});
