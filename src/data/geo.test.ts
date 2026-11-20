import { describe, expect, it } from 'vitest';
import { CITY_COORDS } from './recommendPlaceholders';
import { distanceBucket, estimateDriveMinutes, haversineKm } from './geo';

const coords = (city: string, state: string) => CITY_COORDS[`${city}|${state}`] ?? null;
const bucket = (home: [string, string], campus: [string, string]) =>
  distanceBucket({
    homeCity: home[0],
    homeState: home[1],
    campusCity: campus[0],
    campusState: campus[1],
    onCampusHousing: null,
    coords,
  });

describe('haversineKm', () => {
  it('is 0 for the same point', () => {
    const kl = CITY_COORDS['Kuala Lumpur|Kuala Lumpur'];
    expect(haversineKm(kl, kl)).toBe(0);
  });

  it('Kuala Lumpur to George Town is roughly 285-305 km in a straight line (about 350 km by road)', () => {
    const d = haversineKm(CITY_COORDS['Kuala Lumpur|Kuala Lumpur'], CITY_COORDS['George Town|Penang']);
    expect(d).toBeGreaterThan(285);
    expect(d).toBeLessThan(305);
  });

  it('is symmetric', () => {
    const a = CITY_COORDS['Johor Bahru|Johor'];
    const b = CITY_COORDS['Kota Bharu|Kelantan'];
    expect(haversineKm(a, b)).toBeCloseTo(haversineKm(b, a), 9);
  });
});

describe('estimateDriveMinutes', () => {
  it('uses 55 km/h and a 1.3 road factor by default', () => {
    expect(estimateDriveMinutes(55)).toBeCloseTo(78, 5);
    expect(estimateDriveMinutes(0)).toBe(0);
  });

  it('scales linearly with distance and responds to options', () => {
    expect(estimateDriveMinutes(100)).toBeCloseTo(2 * estimateDriveMinutes(50), 9);
    expect(estimateDriveMinutes(60, { avgSpeedKmh: 60, roadFactor: 1 })).toBeCloseTo(60, 9);
  });
});

describe('distanceBucket', () => {
  it('same city is within30', () => {
    expect(bucket(['Kuala Lumpur', 'Kuala Lumpur'], ['Kuala Lumpur', 'Kuala Lumpur'])).toBe('within30');
  });

  it('Kuala Lumpur and Petaling Jaya are within30 despite different states', () => {
    expect(bucket(['Kuala Lumpur', 'Kuala Lumpur'], ['Petaling Jaya', 'Selangor'])).toBe('within30');
  });

  it('far apart in the same state is over30SameState', () => {
    expect(bucket(['Johor Bahru', 'Johor'], ['Muar', 'Johor'])).toBe('over30SameState');
  });

  it('far apart in different states is outOfState', () => {
    expect(bucket(['Kuala Lumpur', 'Kuala Lumpur'], ['Ipoh', 'Perak'])).toBe('outOfState');
    expect(bucket(['Johor Bahru', 'Johor'], ['George Town', 'Penang'])).toBe('outOfState');
  });

  it('is unknown when either coordinate is missing', () => {
    expect(bucket(['Nowhere', 'Johor'], ['Muar', 'Johor'])).toBe('unknown');
    expect(bucket(['Muar', 'Johor'], ['Nowhere', 'Johor'])).toBe('unknown');
  });
});
