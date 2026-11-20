/**
 * Plain-language explanations for the Recommend Pathways Report. Today they are written by
 * deterministic rules from the ranking result; the ExplanationProvider interface is the seam where
 * a real AI call can replace them later without touching the UI.
 */
import { routeTitle } from './recommendReportView';
import type { BudgetTier, ConditionKey, ConditionResult, Dest, FitBucket, RankedEntry, RankedReport, RecommendProfile, UniInfo } from './recommendTypes';
import { DESTS } from './recommendTypes';

const CONDITION_NAME: Record<ConditionKey, string> = {
  startPlace: 'where you start',
  campusState: 'campus location',
  campusType: 'campus type',
  campusDistance: 'distance from home',
  worldQs: 'QS World ranking',
  subjectQs: 'QS subject ranking',
  intake: 'intake',
};

const CONDITION_LABEL: Record<ConditionKey, string> = {
  startPlace: 'Start',
  campusState: 'Location',
  campusType: 'Campus type',
  campusDistance: 'Distance',
  worldQs: 'QS world',
  subjectQs: 'QS subject',
  intake: 'Intake',
};
const DEST_TITLE: Record<Dest, string> = { MY: 'Malaysia', AU: 'Australia', UK: 'United Kingdom' };
const TIER_NAME: Record<BudgetTier, string> = { value: 'Value', standard: 'Standard', premium: 'Premium' };
const BUCKET_ORDER: FitBucket[] = ['best', 'good', 'relevant', 'all'];
const BUCKET_NAME: Record<FitBucket, string> = { best: 'Best Fit', good: 'Good Fit', relevant: 'Relevant Fit', all: 'matches' };
const MAX_PICKS = 3;

const rm = (amount: number) => `RM${Math.round(amount / 1000)}k`;
const years = (y: number) => `${Math.round(y * 10) / 10} ${Math.round(y * 10) / 10 === 1 ? 'year' : 'years'}`;

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export interface ExplainContext {
  entry: RankedEntry;
  profile: RecommendProfile;
  fieldName: string;
}

export interface Explanation {
  headline: string;
  reasons: string[];
  tradeoffs: string[];
}

export interface SummaryContext {
  report: RankedReport;
  profile: RecommendProfile;
  fieldName: string;
  uni: Record<string, UniInfo>;
}

export interface SummaryFitCount {
  bucket: FitBucket;
  label: string;
  count: number;
}

export interface SummaryPick {
  rank: number;
  name: string;
  qsWorld: number | null;
  fit: FitBucket;
  route: string;
  feeMYR: number;
  /** The fee is already net of a scholarship. */
  afterScholarship: boolean;
  years: number;
  entry: 'comfortable' | 'just';
  /** Anything the student should know about this pick, or null. */
  note: string | null;
  /** The cheapest of this destination's picks (only marked when there are several). */
  lowestCost: boolean;
}

export interface SummarySection {
  dest: Dest;
  heading: string;
  budget: string | null;
  counts: SummaryFitCount[];
  picks: SummaryPick[];
  /** Shown instead of picks when nothing matched. */
  empty: string | null;
}

export interface Summary {
  title: string;
  field: string;
  priorities: string[];
  universities: number;
  hidden: number;
  sections: SummarySection[];
  notes: string[];
}

export interface ExplanationProvider {
  explainEntry(ctx: ExplainContext): Promise<Explanation>;
  summarise(ctx: SummaryContext): Promise<Summary>;
}

/** Short on purpose: a one-line verdict, the best route's cost, and only what the checklist and route rows
 * don't already show (which preferences were missed, and thin entry margins). */
export function explainEntryByRules({ entry, profile }: ExplainContext): Explanation {
  const best = entry.best;
  const byKey = new Map<ConditionKey, ConditionResult>(best.conditions.map((r) => [r.key, r]));
  const priorities = profile.priorities;
  const active = priorities.length;
  const name = (k: ConditionKey) => CONDITION_NAME[k];

  const shortfalls = priorities.filter((k) => {
    const status = byKey.get(k)?.status;
    return status === 'unmet' || status === 'unknown';
  });
  const satisfied = best.priorityMet.filter(Boolean).length;

  let headline: string;
  if (active === 0 || entry.bucket === 'all') headline = 'Fits your field, results and budget.';
  else if (entry.bucket === 'best') headline = active === 1 ? 'Meets your priority.' : `Meets all ${active} priorities.`;
  else headline = `Meets ${satisfied} of ${active} priorities.`;

  const c = best.candidate;
  let cost = `Best route: ${routeTitle(c)}. ${rm(c.grossMYR)}, ${years(c.totalYears)}`;
  if (c.tier) cost += `, ${TIER_NAME[c.tier]}`;
  if (c.netMYR !== null && c.waiverPct !== null) cost += `. ${rm(c.netMYR)} after ${c.waiverPct}% scholarship`;
  const reasons = [`${cost}.`];

  const tradeoffs: string[] = [];
  if (shortfalls.length > 0) tradeoffs.push(`Misses: ${joinNames(shortfalls.map(name))}.`);
  if (c.entry.label === 'just') tradeoffs.push('Your results only just meet entry.');
  return { headline, reasons, tradeoffs };
}

export function summariseByRules({ report, profile, fieldName, uni }: SummaryContext): Summary {
  const dests = DESTS.filter((d) => profile.dests.includes(d));
  const total = dests.reduce((n, d) => n + BUCKET_ORDER.reduce((m, b) => m + (report.byDest[d]?.[b].length ?? 0), 0), 0);

  const sections: SummarySection[] = [];
  let justMeets = 0;
  let picked = 0;
  let prototypeUsed = false;
  for (const d of dests) {
    const tier = profile.tierByDest[d];
    const base = { dest: d, heading: DEST_TITLE[d], budget: tier ? `${TIER_NAME[tier]} budget` : null };
    const buckets = report.byDest[d];
    if (!buckets) {
      sections.push({ ...base, counts: [], picks: [], empty: 'No university matched your field, results and budget here. A higher budget may open options.' });
      continue;
    }
    const counts = BUCKET_ORDER.filter((b) => buckets[b].length > 0).map((b) => ({ bucket: b, label: BUCKET_NAME[b], count: buckets[b].length }));
    const ordered = BUCKET_ORDER.flatMap((b) => buckets[b].map((entry) => ({ entry, fit: b }))).slice(0, MAX_PICKS);
    const picks: SummaryPick[] = ordered.map(({ entry, fit }, i) => {
      const c = entry.best.candidate;
      picked++;
      if (c.entry.label === 'just') justMeets++;
      if (entry.best.conditions.some((r) => r.status !== 'na' && r.dataQuality !== 'sourced') || c.dataFlags.length > 0) prototypeUsed = true;
      const startMissed = entry.best.conditions.find((r) => r.key === 'startPlace')?.status === 'unmet';
      return {
        rank: i + 1,
        name: entry.uniName,
        qsWorld: uni[entry.uniId]?.qsWorld ?? null,
        fit,
        route: routeTitle(c),
        feeMYR: c.netMYR ?? c.grossMYR,
        afterScholarship: c.netMYR !== null,
        years: c.totalYears,
        entry: c.entry.label === 'just' ? 'just' : 'comfortable',
        note: startMissed ? `Starts ${c.stages[0]?.location === 'MY' ? 'in Malaysia' : 'overseas'}, not as you asked.` : null,
        lowestCost: false,
      };
    });
    if (picks.length > 1) {
      const cheapest = picks.reduce((lo, p) => (p.feeMYR < lo.feeMYR ? p : lo));
      cheapest.lowestCost = true;
    }
    sections.push({ ...base, counts, picks, empty: null });
  }

  const notes = ['Fees are indicative tuition, excluding living costs.'];
  if (justMeets > 0) notes.push(`${justMeets} of ${picked} top picks only just meet entry.`);
  if (prototypeUsed) notes.push('Some details use prototype data.');
  return {
    title: 'Your best-fit pathways',
    field: fieldName,
    priorities: profile.priorities.map((k) => CONDITION_LABEL[k]),
    universities: total,
    hidden: report.hiddenByEligibility,
    sections,
    notes,
  };
}

export function summaryToText(s: Summary): string {
  const parts = [`${s.title}: ${s.field}`];
  parts.push(`${s.universities} ${s.universities === 1 ? 'university fits' : 'universities fit'} your results and budget.`);
  if (s.priorities.length > 0) parts.push(`Your priorities: ${s.priorities.join(', ')}.`);
  if (s.hidden > 0) parts.push(`${s.hidden} further ${s.hidden === 1 ? 'option was' : 'options were'} left out because your results don't meet the entry requirements.`);
  for (const sec of s.sections) {
    parts.push('', `${sec.heading}${sec.budget ? ` (${sec.budget})` : ''}`);
    if (sec.empty) parts.push(sec.empty);
    if (sec.counts.length > 0) parts.push(sec.counts.map((c) => `${c.count} ${c.label}`).join(', '));
    for (const p of sec.picks) {
      const qs = p.qsWorld !== null ? `, QS #${p.qsWorld}` : '';
      const years = Math.round(p.years * 10) / 10;
      parts.push(`${p.rank}. ${p.name}${qs}: ${p.route}, ${rm(p.feeMYR)}${p.afterScholarship ? ' after scholarship' : ''}, ${years} ${years === 1 ? 'year' : 'years'}${p.lowestCost ? ' (lowest cost)' : ''}${p.note ? ` Note: ${p.note}` : ''}`);
    }
  }
  parts.push('', ...s.notes);
  return parts.join('\n');
}

export const ruleBasedProvider: ExplanationProvider = {
  explainEntry: (ctx) => Promise.resolve(explainEntryByRules(ctx)),
  summarise: (ctx) => Promise.resolve(summariseByRules(ctx)),
};
