import { describe, expect, it } from 'vitest';
import { universities } from '../../graph/pathwayData';
import { ukUniversities } from '../../graph/ukPathwayData';
import { auUniversities } from '../../graph/auPathwayData';
import { accommodationFor } from './generate';
import { locateInstitution } from './forPathway';
import type { UniAccommodation } from './types';

function check(info: UniAccommodation, hasHalls = true) {
  expect(info.areas).toHaveLength(3);
  expect(info.onCampus.rooms).toHaveLength(hasHalls ? 3 : 0);
  expect(info.monthlyBudget.min).toBeGreaterThan(0);
  expect(info.monthlyBudget.max).toBeGreaterThan(info.monthlyBudget.min);
  for (const area of info.areas) {
    for (const r of [area.sharedRoom, area.privateRoom, area.studio]) {
      expect(r.min).toBeGreaterThan(0);
      expect(r.max).toBeGreaterThan(r.min);
    }
    expect(area.sharedRoom.min).toBeLessThan(area.studio.min);
    expect(area.travel).toMatch(/min/);
  }
}

describe('simulated student accommodation', () => {
  it('covers every Malaysian, UK and Australian university campus', () => {
    let count = 0;
    for (const u of universities) {
      const place = locateInstitution(`inst-${u.id}`, u.name);
      expect(place, u.name).not.toBeNull();
      check(accommodationFor('MY', u.name, place!.city, place!.region, place!.hasHalls), place!.hasHalls);
      count++;
    }
    for (const u of ukUniversities) {
      const place = locateInstitution(`uk-inst-${u.name}`, u.name);
      expect(place, u.name).not.toBeNull();
      check(accommodationFor('UK', u.name, place!.city, place!.region, place!.hasHalls), place!.hasHalls);
      count++;
    }
    for (const u of auUniversities) {
      const place = locateInstitution(`au-inst-${u.name}`, u.name);
      expect(place, u.name).not.toBeNull();
      check(accommodationFor('AU', u.name, place!.city, place!.region, place!.hasHalls), place!.hasHalls);
      count++;
    }
    expect(count).toBeGreaterThan(100);
  });

  it('is the same every time for the same university', () => {
    expect(accommodationFor('UK', 'University of Leeds', 'Leeds', 'England')).toEqual(accommodationFor('UK', 'University of Leeds', 'Leeds', 'England'));
  });

  it('makes London dearer than Sheffield, and uses each country’s currency', () => {
    const london = accommodationFor('UK', 'X', 'London', 'England');
    const sheffield = accommodationFor('UK', 'X', 'Sheffield', 'England');
    expect(london.areas[0].privateRoom.min).toBeGreaterThan(sheffield.areas[0].privateRoom.min);
    expect(london.symbol).toBe('£');
    expect(accommodationFor('AU', 'X', 'Sydney', 'New South Wales').symbol).toBe('A$');
    expect(accommodationFor('MY', 'X', 'Cyberjaya', 'Selangor').symbol).toBe('RM');
  });

  it('falls back to a small-town set for a campus place it has no table for', () => {
    const info = accommodationFor('AU', 'X', 'Mildura', 'Victoria');
    expect(info.areas[0].name).toContain('Mildura');
    check(info);
  });

  it('has no location for an unknown institution', () => {
    expect(locateInstitution('inst-not-a-real-one', 'Nowhere')).toBeNull();
  });

  it('says so when a university has no halls of its own, and still gives a budget', () => {
    const info = accommodationFor('MY', 'HELP University', 'Damansara Heights', 'Kuala Lumpur', false);
    expect(info.onCampus.rooms).toEqual([]);
    expect(info.onCampus.availability).toMatch(/No halls/);
    expect(info.monthlyBudget.min).toBeGreaterThan(0);
  });
});
