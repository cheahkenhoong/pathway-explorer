/**
 * Twinning arrangements: a Malaysian university that teaches the first years of a degree and sends the student on to a UK or Australian
 * partner to finish it (1+2, 2+1, 2+2, 1+3, 3+1, 2+3, 3+2: years in Malaysia + years abroad).
 *
 * ILLUSTRATIVE (prototype) data, like graph/transfer_pathways: the partnerships below are chosen to exercise the app and are not verified
 * agreements. The table lists, per Malaysian university, the overseas partners; the options for one field are then worked out from the
 * graph (the partner must actually teach the field, both programmes need a cost and a length) and each pair gets one or two splits
 * picked deterministically from the ones that fit the Malaysian programme's length.
 */
import type { GraphIndex } from './traversal';
import type { Pathway, TransferSpec } from '../types/pathway';
import { synthesizePhaseSplit } from './phaseSplit';

export type TwinningCountry = 'UK' | 'AU';

/** Slug used by the UK/AU graph generators for institution ids (kept as a local copy: house convention). */
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const ukId = (name: string) => `uk-inst-${slug(name)}`;
const auId = (name: string) => `au-inst-${slug(name)}`;

interface PartnerSet {
  /** Overseas universities by name (as in pathway-data/{uk,au}/universities.json). */
  uk: string[];
  au: string[];
  /** For a branch campus, its own university abroad: every split that fits is offered to that one, not just one or two. */
  home?: string;
}

/** Malaysian private colleges and overseas branch campuses (not the public universities) with their illustrative partners. */
export const TWINNING_PARTNERS: Record<string, PartnerSet> = {
  'inst-taylors': {
    uk: ['University of Sheffield', 'Newcastle University', 'University of Liverpool', 'Coventry University', 'University of Hertfordshire', 'Oxford Brookes University', 'University of Greenwich'],
    au: ['Deakin University', 'RMIT University', 'Griffith University', 'University of Wollongong', 'La Trobe University', 'Macquarie University'],
  },
  'inst-sunway': {
    uk: ['University of Manchester', 'University of Leeds', 'University of Exeter', 'Kingston University', 'Middlesex University', 'UWE Bristol', 'Anglia Ruskin University'],
    au: ['University of Technology Sydney (UTS)', 'Curtin University', 'Monash University', 'Flinders University', 'Queensland University of Technology (QUT)', 'University of Newcastle'],
  },
  'inst-apu': {
    uk: ['Coventry University', 'University of Hertfordshire', 'University of Sunderland', 'Teesside University', 'Liverpool John Moores University', 'Birmingham City University'],
    au: ['Deakin University', 'Western Sydney University', 'Victoria University', 'Edith Cowan University (ECU)', 'University of Canberra', 'Federation University Australia'],
  },
  'inst-help': {
    uk: ['Cardiff University', 'University of Glasgow', 'Queen Mary University of London', 'Kingston University', 'University of Brighton', 'University of Lancashire'],
    au: ['RMIT University', 'University of Queensland (UQ)', 'UNSW Sydney', 'Griffith University', 'James Cook University (JCU)', 'Murdoch University'],
  },
  'inst-inti': {
    uk: ['Coventry University', 'University of Derby', 'University of Hertfordshire', 'Anglia Ruskin University', 'Birmingham City University', 'University of Greenwich'],
    au: ['Swinburne University of Technology', 'Deakin University', 'University of Newcastle', 'La Trobe University', 'Southern Cross University', 'University of Southern Queensland (UniSQ)'],
  },
  'inst-mmu': {
    uk: ['Teesside University', 'University of Lancashire', 'Middlesex University', 'University of Derby', 'Robert Gordon University'],
    au: ['Swinburne University of Technology', 'Macquarie University', 'University of Wollongong', 'Flinders University', 'University of Tasmania (UTAS)'],
  },
  'inst-tarumt': {
    uk: ['UWE Bristol', 'Oxford Brookes University', 'University of Greenwich', 'Coventry University', 'University of Cumbria', 'London Metropolitan University'],
    au: ['Curtin University', 'Western Sydney University', 'Deakin University', 'Charles Sturt University', 'University of Canberra'],
  },
  'inst-utar': {
    uk: ['University of Leeds', 'Newcastle University', 'University of Liverpool', 'University of Nottingham', 'University of Warwick'],
    au: ['University of Queensland (UQ)', 'UNSW Sydney', 'University of Sydney', 'University of Western Australia (UWA)', 'Monash University'],
  },
  'inst-unitar': {
    uk: ['Anglia Ruskin University', 'Middlesex University', 'University of West London', 'London Metropolitan University', 'University of Derby'],
    au: ['Victoria University', 'Federation University Australia', 'CQUniversity', 'Western Sydney University', 'Torrens University Australia'],
  },
  'inst-segi': {
    uk: ['Coventry University', 'University of Sunderland', 'Teesside University', 'Kingston University', 'University of Greenwich', 'University of Cumbria'],
    au: ['Edith Cowan University (ECU)', 'University of Wollongong', 'Murdoch University', 'University of New England (UNE)', 'University of the Sunshine Coast (UniSC)'],
  },
  'inst-imu': {
    uk: ['University of Liverpool', 'University of Manchester', 'Newcastle University', 'University of Nottingham', 'University of Leeds', 'Cardiff University', "Queen's University Belfast", 'University of Glasgow'],
    au: ['University of Queensland (UQ)', 'UNSW Sydney', 'Monash University', 'University of Western Australia (UWA)', 'Flinders University', 'Griffith University', 'James Cook University (JCU)', 'Curtin University'],
  },
  // Overseas branch campuses send students on to their own home campus, and to other universities in that country.
  'inst-uow': { uk: [], au: ['University of Wollongong', 'UNSW Sydney', 'Macquarie University', 'University of Newcastle', 'Deakin University'], home: 'University of Wollongong' },
  'inst-monash': { uk: [], au: ['Monash University', 'University of Melbourne', 'Australian National University (ANU)', 'University of Queensland (UQ)', 'Deakin University'], home: 'Monash University' },
  'inst-curtin': { uk: [], au: ['Curtin University', 'University of Western Australia (UWA)', 'Murdoch University', 'Edith Cowan University (ECU)', 'University of Queensland (UQ)'], home: 'Curtin University' },
  'inst-swinburne': { uk: [], au: ['Swinburne University of Technology', 'Monash University', 'Deakin University', 'La Trobe University', 'RMIT University'], home: 'Swinburne University of Technology' },
  'inst-nottingham': { uk: ['University of Nottingham', 'University of Sheffield', 'University of Leeds', 'University of Birmingham', 'University of Warwick'], au: [], home: 'University of Nottingham' },
  'inst-southampton': { uk: ['University of Southampton', 'University of Bristol', 'University of Exeter', 'University of York', 'Cardiff University'], au: [], home: 'University of Southampton' },
  // Their own universities abroad are not in the data, so these two list other UK universities only.
  'inst-reading': { uk: ['University of Leeds', 'University of Exeter', 'University of Hertfordshire', 'Oxford Brookes University'], au: [] },
  'inst-heriot': { uk: ['University of Edinburgh', 'University of Glasgow', 'Robert Gordon University', 'Abertay University'], au: [] },
};

/**
 * The splits (years in Malaysia + years abroad) that fit a Malaysian programme of this many whole years, in the order offered. Only splits
 * that add up to the programme make sense, so 2+3 and 3+2 exist only for 5-year programmes (medicine, dentistry, veterinary).
 */
const SPLITS_BY_MY_YEARS: Record<number, [number, number][]> = {
  3: [[2, 1], [1, 2]],
  4: [[2, 2], [1, 3], [3, 1]],
  5: [[2, 3], [3, 2]],
};

export interface TwinningOption {
  /** Stable key: Malaysian university | field | partner | split. */
  key: string;
  myInstitutionId: string;
  fieldId: string;
  targetInstitutionId: string;
  targetName: string;
  targetCountry: TwinningCountry;
  localYears: number;
  yearsAbroad: number;
  /** "2+1": years in Malaysia + years abroad. */
  label: string;
  /** Estimated total fees for the whole programme (both phases, at each side's own annual rate). */
  totalMYR: number;
  /** Always false for now: these partnerships are illustrative. */
  verified: false;
}

/** A small deterministic hash (djb2), a local copy like the other seeded helpers. */
function hashString(text: string): number {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h;
}

function offeringEdge(index: GraphIndex, degreeNodeId: string, institutionId: string) {
  const edge = (index.outgoing[degreeNodeId] ?? []).find((e) => e.to === institutionId);
  return edge && edge.offeringCostMYR !== undefined && edge.offeringDurationMonths !== undefined ? { cost: edge.offeringCostMYR, months: edge.offeringDurationMonths } : null;
}

/**
 * The Malaysian branch campus of an overseas university (Monash University Malaysia for Monash University), or null when it has none.
 * Read from the branch campuses in the table above, so there is one list of them.
 */
export function homeCampusFor(overseasInstitutionId: string): string | null {
  for (const [myId, set] of Object.entries(TWINNING_PARTNERS)) {
    if (set.home && (ukId(set.home) === overseasInstitutionId || auId(set.home) === overseasInstitutionId)) return myId;
  }
  return null;
}

/** Whether this Malaysian university lists this overseas institution as a twinning partner (for any field). */
export function isTwinningPair(myInstitutionId: string, targetInstitutionId: string): boolean {
  const set = TWINNING_PARTNERS[myInstitutionId];
  if (!set) return false;
  return set.uk.some((n) => ukId(n) === targetInstitutionId) || set.au.some((n) => auId(n) === targetInstitutionId);
}

/**
 * The splits one pair offers for one field: one or two of those that fit the Malaysian programme's length and the partner's (every one
 * that fits, from a branch campus to its own university). Deterministic, and shared by the course box and the recommender so they always agree.
 */
export function splitsForPair(myInstitutionId: string, targetInstitutionId: string, fieldId: string, myMonths: number, targetMonths: number): [number, number][] {
  const splits = SPLITS_BY_MY_YEARS[Math.round(myMonths / 12)];
  if (!splits) return [];
  const fitting = splits.filter(([, abroad]) => abroad <= targetMonths / 12);
  if (fitting.length === 0) return [];
  const home = TWINNING_PARTNERS[myInstitutionId]?.home;
  if (home && (ukId(home) === targetInstitutionId || auId(home) === targetInstitutionId)) return fitting;
  const h = hashString(`${myInstitutionId}|${fieldId}|${targetInstitutionId}`);
  // One split, and in a third of cases a second, so lists stay varied but short.
  return [fitting[h % fitting.length], ...(h % 3 === 0 && fitting.length > 1 ? [fitting[(h + 1) % fitting.length]] : [])];
}

/** Every twinning option for one Malaysian university and field (empty when it has no partner that teaches the field). Deterministic. */
export function twinningOptionsFor(index: GraphIndex, myInstitutionId: string, fieldId: string): TwinningOption[] {
  const partners = TWINNING_PARTNERS[myInstitutionId];
  if (!partners) return [];
  const mine = offeringEdge(index, `degree-${fieldId}`, myInstitutionId);
  if (!mine) return [];
  if (!SPLITS_BY_MY_YEARS[Math.round(mine.months / 12)]) return [];

  const out: TwinningOption[] = [];
  const countries: [TwinningCountry, string[], (n: string) => string][] = [
    ['UK', partners.uk, ukId],
    ['AU', partners.au, auId],
  ];
  for (const [country, names, toId] of countries) {
    for (const name of names) {
      const targetId = toId(name);
      const target = offeringEdge(index, `${country.toLowerCase()}-degree-${fieldId}`, targetId);
      if (!target) continue;
      for (const [local, abroad] of splitsForPair(myInstitutionId, targetId, fieldId, mine.months, target.months)) {
        const phase = synthesizePhaseSplit({
          sourceOfferingCostMYR: mine.cost,
          sourceOfferingDurationMonths: mine.months,
          yearsAbroad: abroad,
          targetOfferingCostMYR: target.cost,
          targetOfferingDurationMonths: target.months,
          costStrategy: 'always-real-rate',
        });
        out.push({
          key: `${myInstitutionId}|${fieldId}|${targetId}|${local}+${abroad}`,
          myInstitutionId,
          fieldId,
          targetInstitutionId: targetId,
          targetName: index.graph.nodes[targetId]?.name ?? name,
          targetCountry: country,
          localYears: local,
          yearsAbroad: abroad,
          label: `${local}+${abroad}`,
          totalMYR: phase.myPhaseCostMYR + phase.ukPhaseCostMYR,
          verified: false,
        });
      }
    }
  }
  // UK first, then Australia; cheapest first inside each country.
  return out.sort((a, b) => (a.targetCountry === b.targetCountry ? a.totalMYR - b.totalMYR || (a.key < b.key ? -1 : 1) : a.targetCountry === 'UK' ? -1 : 1));
}

/** What the institution list shows next to a university for this field: how many twinning options it has and in which countries. */
export function twinningSummaryFor(index: GraphIndex, myInstitutionId: string, fieldId: string): { count: number; countries: TwinningCountry[]; labels: string[] } {
  const options = twinningOptionsFor(index, myInstitutionId, fieldId);
  return {
    count: options.length,
    countries: (['UK', 'AU'] as const).filter((c) => options.some((o) => o.targetCountry === c)),
    labels: [...new Set(options.map((o) => o.label))],
  };
}

/** The transfer to add to the canvas for a picked option: an official twinning, priced off each side's own rate. */
export function transferSpecFor(option: TwinningOption): TransferSpec {
  return { origin: 'official', targetInstitutionId: option.targetInstitutionId, targetCountry: option.targetCountry, yearsAbroad: option.yearsAbroad, costBasis: 'real-rate' };
}

/** Which option a degree's existing transfer child stands for, if it is one of these. */
export function selectedTwinningKey(options: TwinningOption[], transfer: TransferSpec | null | undefined): string | null {
  if (!transfer) return null;
  return options.find((o) => o.targetInstitutionId === transfer.targetInstitutionId && o.yearsAbroad === transfer.yearsAbroad)?.key ?? null;
}

export type TwinningPlan = { ok: true; removeChildIds: string[]; add: TransferSpec | null } | { ok: false; reason: 'has-next-stage' };

/**
 * What to do to the canvas when the student picks (or clears) a twinning option on a degree card: drop its current transfer child and add
 * the new one. Refused when the card already has an ordinary next stage, because a degree holds one child and the student has built
 * something there. Choosing the option that is already there changes nothing.
 */
export function planTwinningChange(pathway: Pathway, treeNodeId: string, spec: TransferSpec | null): TwinningPlan {
  const node = pathway.nodes[treeNodeId];
  if (!node) return { ok: true, removeChildIds: [], add: null };
  const children = node.childrenIds.map((id) => pathway.nodes[id]).filter((c): c is NonNullable<typeof c> => Boolean(c));
  if (children.some((c) => !c.transfer)) return { ok: false, reason: 'has-next-stage' };
  const current = children[0]?.transfer ?? null;
  if (spec && current && current.targetInstitutionId === spec.targetInstitutionId && current.yearsAbroad === spec.yearsAbroad) {
    return { ok: true, removeChildIds: [], add: null };
  }
  return { ok: true, removeChildIds: children.map((c) => c.id), add: spec };
}

/**
 * Official-transfer children to drop when a university is (re)selected on a degree card. Only a real change of university (or clearing it)
 * removes them, so picking a twinning option and then re-selecting the same university keeps it; the auto-attached arrangement
 * (Southampton) is kept when it still applies.
 */
export function officialChildrenToRemove(pathway: Pathway, treeNodeId: string, newInstitutionId: string | null, auto: TransferSpec | null): string[] {
  const node = pathway.nodes[treeNodeId];
  if (!node) return [];
  const changed = newInstitutionId !== node.selectedInstitutionId;
  return node.childrenIds.filter((id) => {
    const t = pathway.nodes[id]?.transfer;
    if (t?.origin !== 'official') return false;
    if (auto && t.targetInstitutionId === auto.targetInstitutionId) return false;
    return changed || !newInstitutionId;
  });
}
