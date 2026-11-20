import { describe, expect, it } from 'vitest';
import { reelsByUniversity } from '../data/instagramReels';
import { campusReelsFor, universityIdFromInstitutionNodeId } from './reelPlacement';
import { universities } from '../graph/pathwayData';

describe('instagram reels data', () => {
  it('only uses real university ids and Instagram post or reel links', () => {
    const ids = new Set(universities.map((u) => u.id));
    for (const [uni, reels] of Object.entries(reelsByUniversity)) {
      expect(ids.has(uni), uni).toBe(true);
      for (const r of reels) expect(r.url).toMatch(/^https:\/\/www\.instagram\.com\/(p|reel)\/[A-Za-z0-9_-]+\/$/);
    }
  });
});

describe('reel placement', () => {
  it('reads a university id from an institution node id, only for universities that have reels', () => {
    expect(universityIdFromInstitutionNodeId('inst-apu')).toBe('apu');
    expect(universityIdFromInstitutionNodeId('inst-utar')).toBeNull();
    expect(universityIdFromInstitutionNodeId('uk-inst-x')).toBeNull();
    expect(universityIdFromInstitutionNodeId(null)).toBeNull();
  });

  it('lists a university’s campus tour reels, and none for an unknown university', () => {
    expect(campusReelsFor('apu').length).toBeGreaterThan(0);
    expect(campusReelsFor('apu').every((r) => r.kind === 'campus')).toBe(true);
    expect(campusReelsFor('nothing')).toEqual([]);
    expect(campusReelsFor(null)).toEqual([]);
  });
});
