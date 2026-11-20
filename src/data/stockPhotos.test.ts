import { describe, expect, it } from 'vitest';
import { stockPhotoFor } from './stockPhotos';
import type { StockTheme } from '../myStudentLife/stockTheme';

// The saved files, found by Vite at build/test time.
const SAVED = Object.keys(import.meta.glob('../../public/stock/*.jpg')).map((p) => p.split('/').pop());

const THEMES: StockTheme[] = [
  'campus', 'campus-street', 'library', 'group-study', 'lecture', 'lab', 'workshop', 'kitchen', 'studio', 'society', 'food', 'nature',
  'graduation', 'coding', 'clinical', 'winter', 'city', 'moving', 'commute', 'room', 'street-my', 'street-uk', 'street-au', 'halls-my',
  'halls-uk', 'halls-au',
];

const SEEDS = ['apu', 'sunway', 'monash', 'taylors', 'imu', 'leeds', 'melbourne'];

describe('stock photos', () => {
  it('has a saved, credited photo for every theme, whichever seed picks it', () => {
    for (const theme of THEMES) {
      for (const seed of SEEDS) {
        const photo = stockPhotoFor(theme, seed);
        expect(photo.credit.length, theme).toBeGreaterThan(0);
        expect(photo.license, theme).toBe('Unsplash License');
        expect(photo.page, theme).toMatch(/^https:\/\/unsplash\.com\/photos\//);
        expect(SAVED, photo.url).toContain(photo.url.split('/').pop());
      }
    }
  });

  it('gives the same photo for the same seed and spreads different seeds over a theme’s pool', () => {
    expect(stockPhotoFor('campus', 'apu')).toEqual(stockPhotoFor('campus', 'apu'));
    for (const theme of ['campus', 'library', 'room', 'street-my', 'street-uk', 'food'] as StockTheme[]) {
      const urls = new Set(SEEDS.map((seed) => stockPhotoFor(theme, seed).url));
      expect(urls.size, theme).toBeGreaterThan(1);
    }
  });

  it('prefers a photo of the place it is asked for, and keeps place photos for their own place', () => {
    expect(stockPhotoFor('street-au', 'x', 'Brisbane').tags).toContain('Brisbane');
    expect(stockPhotoFor('street-uk', 'x', 'Edinburgh').tags).toContain('Edinburgh');
    expect(stockPhotoFor('street-my', 'x', 'Penang').tags).toContain('Penang');
    // A UK city with no photo of its own gets a generic (untagged) street photo, never another city's.
    for (const seed of SEEDS) expect(stockPhotoFor('street-uk', seed, 'Sheffield').tags).toBeUndefined();
  });
});
