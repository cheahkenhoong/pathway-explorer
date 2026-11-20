// Which kind of stock photo suits a media placeholder, from its label (and, for the accommodation slides, a hint in its id).
// Pure matching only; the photos themselves are listed in data/stockPhotos.ts.

export type StockTheme =
  | 'campus'
  | 'campus-street'
  | 'library'
  | 'group-study'
  | 'lecture'
  | 'lab'
  | 'workshop'
  | 'kitchen'
  | 'studio'
  | 'society'
  | 'food'
  | 'nature'
  | 'graduation'
  | 'coding'
  | 'clinical'
  | 'winter'
  | 'city'
  | 'moving'
  | 'commute'
  | 'room'
  | 'street-my'
  | 'street-uk'
  | 'street-au'
  | 'halls-my'
  | 'halls-uk'
  | 'halls-au';

/** First match wins, so the specific themes come first. */
const RULES: [RegExp, StockTheme][] = [
  [/kitchen|culinary|service/i, 'kitchen'],
  [/anatomy|dissection|dispensing|phantom|lab\b|laboratory/i, 'lab'],
  [/ward|clinical|hospital|drilling/i, 'clinical'],
  [/workshop|makerspace|engineering|design project/i, 'workshop'],
  [/studio|portfolio|crit\b|wall/i, 'studio'],
  [/cod(e|ed|ing)|programming/i, 'coding'],
  [/moot|lecture|exam|statistics/i, 'lecture'],
  [/graduate|first six months|hired/i, 'graduation'],
  [/winter/i, 'winter'],
  [/mulu|niah|bako|weekend trip|trip/i, 'nature'],
  [/food/i, 'food'],
  [/society|malaysian night|event/i, 'society'],
  [/move-in|moved|relocat|first month|first semester|living away/i, 'moving'],
  [/commute/i, 'commute'],
  [/sydney|melbourne|cost of living|destination (city|campus)/i, 'city'],
  [/study session|common room|team/i, 'group-study'],
  [/room/i, 'room'],
  [/street level|township|courtyard|street/i, 'campus-street'],
  [/library/i, 'library'],
];

/** Accommodation slots are identified as `accom:<university>:<slide>:<country>` (see AccommodationScreens.tsx), which is enough to
 * pick a photo of the right kind of place for that country. Every other slot is matched from its label. */
export function stockThemeFor(label: string, atomId: string): StockTheme {
  if (atomId.startsWith('accom:')) {
    const [, , slide, country] = atomId.split(':');
    if (slide === 'halls') return country === 'UK' ? 'halls-uk' : country === 'AU' ? 'halls-au' : 'halls-my';
    if (slide === 'overview') return 'room';
    return country === 'UK' ? 'street-uk' : country === 'AU' ? 'street-au' : 'street-my';
  }
  for (const [pattern, theme] of RULES) if (pattern.test(label)) return theme;
  return 'campus';
}

/** The place an accommodation slot is about (`accom:<university>:<slide>:<country>:<place>`), or undefined for other slots. */
export function stockPlaceFor(atomId: string): string | undefined {
  return atomId.startsWith('accom:') ? atomId.split(':')[4] : undefined;
}
