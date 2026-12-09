/**
 * Other things a student might type for a pre-university or professional programme (editorial, hand-reviewed), beyond its own name.
 * Keys are graph node ids: graph/programmeSearch.test.ts fails if one does not exist.
 */
export const PROGRAMME_SEARCH_ALIASES: Record<string, string[]> = {
  a_level: ['a level', 'alevel', 'a levels', 'gce'],
  ausmat: ['australian matriculation', 'wace'],
  sace: ['sam', 'south australian matriculation'],
  cimp: ['canadian pre university', 'canadian international matriculation'],
  mufy: ['monash foundation', 'monash university foundation year'],
  ibdp: ['ib', 'ib diploma', 'international baccalaureate'],
  stpm: ['form 6', 'form six'],
  uec: ['unified examination', 'independent school'],
  matrikulasi: ['matriculation', 'matrik'],
  'certificate-vocational': ['certificate', 'vocational', 'tvet'],
  'acca-direct': ['acca', 'chartered accountant', 'accountancy professional'],
};
