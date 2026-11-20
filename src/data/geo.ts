export interface LatLng {
  lat: number;
  lng: number;
}

export type DistanceBucket = 'onCampus' | 'within30' | 'over30SameState' | 'outOfState' | 'unknown';

const EARTH_RADIUS_KM = 6371;

const toRad = (deg: number): number => (deg * Math.PI) / 180;

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** ASSUMPTION, not measured: 55 km/h average speed over a road distance 1.3x the straight line. */
export function estimateDriveMinutes(
  km: number,
  opts: { avgSpeedKmh?: number; roadFactor?: number } = {},
): number {
  const { avgSpeedKmh = 55, roadFactor = 1.3 } = opts;
  return ((km * roadFactor) / avgSpeedKmh) * 60;
}

const DRIVE_LIMIT_MINUTES = 30;

const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Purely geometric: 'onCampus' is never returned here (the caller applies it from
 * `onCampusHousing`), and it stays in the type only so DistancePref-style consumers can share it. */
export function distanceBucket(args: {
  homeCity: string;
  homeState: string;
  campusCity: string;
  campusState: string;
  onCampusHousing: boolean | null;
  coords: (city: string, state: string) => LatLng | null;
}): DistanceBucket {
  const home = args.coords(args.homeCity, args.homeState);
  const campus = args.coords(args.campusCity, args.campusState);
  if (!home || !campus) return 'unknown';
  const minutes = estimateDriveMinutes(haversineKm(home, campus));
  if (minutes <= DRIVE_LIMIT_MINUTES) return 'within30';
  return sameName(args.homeState, args.campusState) ? 'over30SameState' : 'outOfState';
}
