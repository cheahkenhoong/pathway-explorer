/**
 * Where a degree can move on to, beyond the Malaysia-to-overseas twinning table (graph/twinningArrangements.ts):
 *  - a Malaysian university into a higher-tier Malaysian one;
 *  - a degree taken wholly abroad into a higher tier in the same country (non-Group of Eight into Group of Eight, non-Russell Group into
 *    Russell Group).
 *
 * ILLUSTRATIVE (prototype) data, hand-set at the user's request: these are not verified agreements. The screens do not say so (the user's choice), so real lists should replace them.
 * graph/transferNetwork.test.ts checks every name is real and the tiers hold.
 */

import { TWINNING_PARTNERS, isTwinningPair } from './twinningArrangements';

/** Slug used by the UK/AU graph generators for institution ids (kept as a local copy: house convention). */
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const ukId = (name: string) => `uk-inst-${slug(name)}`;
const auId = (name: string) => `au-inst-${slug(name)}`;

/** Regulated courses do not move between universities part-way in the "move up a tier" kinds. */
export const NO_UPGRADE_FIELDS: ReadonlySet<string> = new Set(['medicine', 'dentistry', 'vetmed']);

const my = (...ids: string[]) => ids.map((id) => `inst-${id}`);

/** Lower-tier Malaysian university → the higher-tier ones it can move into. */
export const MY_UPGRADES: Record<string, string[]> = {
  'inst-apu': my('taylors', 'sunway', 'monash', 'nottingham'),
  'inst-inti': my('taylors', 'sunway', 'utp', 'nottingham'),
  'inst-segi': my('sunway', 'taylors', 'um'),
  'inst-help': my('monash', 'sunway', 'taylors'),
  'inst-mmu': my('um', 'utm', 'taylors'),
  'inst-unitar': my('sunway', 'upm', 'taylors'),
  'inst-utar': my('um', 'usm', 'ukm'),
  'inst-tarumt': my('um', 'utm', 'upm'),
  'inst-uniten': my('utm', 'utp', 'um'),
  'inst-raffles': my('taylors', 'sunway'),
};

const au = (source: string, ...targets: string[]): [string, string[]] => [auId(source), targets.map(auId)];
const uk = (source: string, ...targets: string[]): [string, string[]] => [ukId(source), targets.map(ukId)];

const MELB = 'University of Melbourne';
const ANU = 'Australian National University (ANU)';
const SYD = 'University of Sydney';

/** A university abroad → the higher tier in the same country, for a student doing the whole degree there. */
export const ABROAD_UPGRADES: Record<string, string[]> = Object.fromEntries([
  au('RMIT University', MELB, ANU),
  au('Deakin University', MELB, 'Monash University'),
  au('Swinburne University of Technology', 'Monash University', MELB),
  au('La Trobe University', 'Monash University', ANU),
  au('Macquarie University', SYD, 'UNSW Sydney'),
  au('University of Technology Sydney (UTS)', 'UNSW Sydney', SYD),
  au('Western Sydney University', SYD, 'UNSW Sydney'),
  au('Griffith University', 'University of Queensland (UQ)', 'UNSW Sydney'),
  au('Queensland University of Technology (QUT)', 'University of Queensland (UQ)'),
  au('Curtin University', 'University of Western Australia (UWA)'),
  au('Murdoch University', 'University of Western Australia (UWA)'),
  au('Flinders University', 'Adelaide University'),
  au('University of Wollongong', 'UNSW Sydney', SYD),
  au('Victoria University', MELB, 'Monash University'),
  uk('Coventry University', 'University of Warwick', 'University of Birmingham'),
  uk('University of Hertfordshire', "King's College London", 'Queen Mary University of London'),
  uk('Kingston University', "King's College London", 'Queen Mary University of London'),
  uk('UWE Bristol', 'University of Bristol', 'Cardiff University'),
  uk('Oxford Brookes University', 'University of Southampton', 'University of Bristol'),
  uk('University of Greenwich', 'Queen Mary University of London', "King's College London"),
  uk('Liverpool John Moores University', 'University of Liverpool', 'University of Manchester'),
  uk('Birmingham City University', 'University of Birmingham', 'University of Warwick'),
  uk('Teesside University', 'Newcastle University', 'Durham University'),
  uk('University of Brighton', 'University of Southampton', 'University of Exeter'),
  uk('University of Lancashire', 'University of Manchester', 'University of Leeds'),
  uk('Anglia Ruskin University', 'Queen Mary University of London', 'University of Nottingham'),
  uk('University of Derby', 'University of Nottingham', 'University of Sheffield'),
  uk('University of Sunderland', 'Newcastle University'),
]);

/** Whether any student can move on from this university (a twinning partner list or a tier above it), so a link to that list is worth showing. */
export function hasOnwardRoutes(instId: string): boolean {
  return instId in TWINNING_PARTNERS || instId in MY_UPGRADES || instId in ABROAD_UPGRADES;
}

/** Whether the tables list a move from one university to the other (a twinning partner, or a tier above). The transfer view shows only
 * these, so it agrees with the course box rather than picking up the older recommendation data's partners. */
export function isListedMove(fromInstId: string, toInstId: string): boolean {
  return isTwinningPair(fromInstId, toInstId) || (MY_UPGRADES[fromInstId]?.includes(toInstId) ?? false) || (ABROAD_UPGRADES[fromInstId]?.includes(toInstId) ?? false);
}
