import type { GraphNode } from '../types/graph';
import type { Pathway, PathwayTreeNode } from '../types/pathway';
import type { PtptnOriginCountry } from '../engines/ptptn';
import { stageForGraphNode } from './specialScholarships';

/**
 * Instant waivers — small, university-specific fee waivers that apply AUTOMATICALLY when the student's situation matches, with
 * nothing to apply for or prove in the app (contrast the "Conditional waivers" in data/specialScholarships.ts, which the student
 * reads and ticks themselves). Four kinds:
 *  - early_bird: confirm your place early.
 *  - field: the course is in a field the university rewards (STEM and a few arts/humanities fields).
 *  - qualification: the student's starting qualification (IGCSE, A-Level, UEC, AUSMAT...).
 *  - country: the student's country of origin (foreign universities rewarding Malaysian students).
 *
 * PROTOTYPE DATA: which university offers which waiver, and for how much, is simulated — generated deterministically from the
 * university's id (same answer every run, every session), the same way graph/courses.ts and graph/programmeInfoContent.ts
 * invent their sample content. Amounts are RM100-1,000 for Malaysian universities, and £ / A$ for UK / Australian ones with an
 * indicative RM equivalent (rates below, taken from the ratio of total_rm to total_gbp / total_aud in the fee data).
 *
 * Nothing here is stored per card except the student's opt-outs (PathwayTreeNode.instantWaiverOptOuts); everything else is
 * derived from the card, so changing the university, course or starting point re-evaluates it.
 */

export type InstantWaiverKind = 'early_bird' | 'field' | 'qualification' | 'country';
export type WaiverCurrency = 'MYR' | 'GBP' | 'AUD';

/** Indicative RM per 1 unit of currency (RM1,176,000 / £210,000 = 5.6; RM1,488,000 / A$480,000 = 3.1 in the fee data). */
export const INDICATIVE_RM_PER_UNIT: Record<WaiverCurrency, number> = { MYR: 1, GBP: 5.6, AUD: 3.1 };

export interface InstantWaiverRule {
  /** Stable id, unique across universities: `${institutionId}:${kind}`. */
  id: string;
  institutionId: string;
  kind: InstantWaiverKind;
  /** Short name shown in lists, e.g. "Early bird waiver". */
  label: string;
  amount: { value: number; currency: WaiverCurrency };
  /** field kind: the field ids it covers. */
  fields?: string[];
  /** qualification kind: the starting-qualification graph node ids it covers. */
  qualifications?: string[];
  /** country kind: the origin countries it covers. */
  origins?: PtptnOriginCountry[];
}

/** Field ids counted as STEM — a local literal list (this codebase's "independent literal copies over coupling" convention). */
const STEM_FIELDS = [
  'engineering', 'mech_eng', 'ee_eng', 'civil_eng', 'compsci', 'cyber', 'ai', 'datasci', 'biotech', 'biomed', 'actuarial',
  'zoology', 'forensic', 'marine_bio', 'env_sci', 'neuroscience', 'genetics', 'astrophysics', 'geology', 'aerospace', 'mining_eng', 'agri_sci',
];
/** Arts / humanities fields a university may add on top of STEM. */
const ARTS_FIELDS = ['arts', 'education', 'ece', 'psychology', 'culinary'];
const FIELD_LABEL: Record<string, string> = {
  arts: 'Arts', education: 'Education', ece: 'Early Childhood Education', psychology: 'Psychology', culinary: 'Culinary Arts',
};
/** Starting qualifications a university can reward. */
const QUALIFICATION_POOL = ['igcse', 'a_level', 'uec', 'ausmat'];
export const QUALIFICATION_LABEL: Record<string, string> = { igcse: 'IGCSE', a_level: 'A-Level', uec: 'UEC', ausmat: 'AUSMAT' };

/** Share of universities that offer each kind (the real list is checked in the tests to be at least half). */
const CHANCE: Record<InstantWaiverKind, number> = { early_bird: 0.75, field: 0.65, qualification: 0.65, country: 0.65 };

function hashString(value: string): number {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) hash = (hash * 33 + value.charCodeAt(i)) >>> 0;
  return hash;
}

function chosen(institutionId: string, kind: InstantWaiverKind): boolean {
  return (hashString(`${institutionId}:${kind}:on`) % 1000) / 1000 < CHANCE[kind];
}

function pickDistinct<T>(seed: string, pool: readonly T[], count: number): T[] {
  const out: T[] = [];
  for (let attempt = 0; out.length < count && out.length < pool.length; attempt++) {
    const item = pool[hashString(`${seed}#${attempt}`) % pool.length];
    if (!out.includes(item)) out.push(item);
  }
  return out;
}

export function institutionRegion(institutionId: string): 'MY' | 'UK' | 'AU' {
  if (institutionId.startsWith('uk-inst-')) return 'UK';
  if (institutionId.startsWith('au-inst-')) return 'AU';
  return 'MY';
}

function amountFor(institutionId: string, kind: InstantWaiverKind): InstantWaiverRule['amount'] {
  const h = hashString(`${institutionId}:${kind}:amount`);
  switch (institutionRegion(institutionId)) {
    case 'UK':
      return { value: (2 + (h % 9)) * 50, currency: 'GBP' }; // £100-£500
    case 'AU':
      return { value: (3 + (h % 12)) * 50, currency: 'AUD' }; // A$150-A$700
    default:
      return { value: (1 + (h % 10)) * 100, currency: 'MYR' }; // RM100-RM1,000
  }
}

/** This university's instant waivers (zero to four, one per kind). Deterministic; cheap, but memoised since lists call it per row. */
const rulesCache = new Map<string, InstantWaiverRule[]>();
export function instantWaiverRulesFor(institutionId: string): InstantWaiverRule[] {
  const cached = rulesCache.get(institutionId);
  if (cached) return cached;
  const rules: InstantWaiverRule[] = [];
  const base = (kind: InstantWaiverKind, label: string) => ({
    id: `${institutionId}:${kind}`,
    institutionId,
    kind,
    label,
    amount: amountFor(institutionId, kind),
  });
  if (chosen(institutionId, 'early_bird')) rules.push({ ...base('early_bird', 'Early bird waiver') });
  if (chosen(institutionId, 'field')) {
    const arts = pickDistinct(`${institutionId}:field:arts`, ARTS_FIELDS, 1 + (hashString(`${institutionId}:field:n`) % 2));
    rules.push({ ...base('field', 'STEM & selected arts waiver'), fields: [...STEM_FIELDS, ...arts] });
  }
  if (chosen(institutionId, 'qualification')) {
    const quals = pickDistinct(`${institutionId}:qualification`, QUALIFICATION_POOL, 1 + (hashString(`${institutionId}:qualification:n`) % 3));
    rules.push({ ...base('qualification', 'Starting-qualification waiver'), qualifications: quals });
  }
  if (institutionRegion(institutionId) !== 'MY' && chosen(institutionId, 'country')) {
    rules.push({ ...base('country', 'Malaysian student waiver'), origins: ['MY'] });
  }
  rulesCache.set(institutionId, rules);
  return rules;
}

export function amountMYR(amount: InstantWaiverRule['amount']): number {
  return Math.round((amount.value * INDICATIVE_RM_PER_UNIT[amount.currency]) / 10) * 10;
}

export function formatWaiverAmount(amount: InstantWaiverRule['amount']): string {
  const grouped = amount.value.toLocaleString('en-US');
  return amount.currency === 'GBP' ? `£${grouped}` : amount.currency === 'AUD' ? `A$${grouped}` : `RM${grouped}`;
}

/** What a waiver is judged against: the card's own course and the student. */
export interface InstantWaiverContext {
  institutionId: string;
  /** False for cards that never carry waivers (secondary qualifications, transfers...): nothing applies. */
  stageOk: boolean;
  fieldId: string | null;
  /** The pathway's starting qualification (root graph node id), null when none is chosen yet. */
  rootGraphNodeId: string | null;
  originCountry: PtptnOriginCountry | null;
}

export interface InstantWaiverEntry {
  rule: InstantWaiverRule;
  applies: boolean;
  /** RM equivalent (indicative for £ / A$). Counted only when `applies`. */
  amountMYR: number;
  /** "£250" / "RM500" — the amount in the university's own currency. */
  amountLabel: string;
  /** Plain-language condition, always set ("Confirm your place before the early-bird deadline"). */
  condition: string;
  /** Why it does not apply (when it doesn't). */
  reason: string | null;
  /** The country condition could be checked if the student said where they are from. */
  needsOrigin: boolean;
}

function joinNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
}

function evaluateRule(rule: InstantWaiverRule, ctx: InstantWaiverContext): InstantWaiverEntry {
  let applies = false;
  let condition = '';
  let reason: string | null = null;
  let needsOrigin = false;
  switch (rule.kind) {
    case 'early_bird':
      condition = 'Confirm your place before the early-bird deadline.';
      applies = ctx.stageOk;
      break;
    case 'field': {
      const names = (rule.fields ?? []).filter((f) => !STEM_FIELDS.includes(f)).map((f) => FIELD_LABEL[f] ?? f);
      condition = `For STEM courses${names.length ? ` and ${joinNames(names)}` : ''}.`;
      applies = ctx.stageOk && ctx.fieldId !== null && (rule.fields ?? []).includes(ctx.fieldId);
      if (!applies) reason = 'Not for the field of study you chose.';
      break;
    }
    case 'qualification': {
      const names = (rule.qualifications ?? []).map((q) => QUALIFICATION_LABEL[q] ?? q);
      condition = `For ${joinNames(names)} students.`;
      applies = ctx.stageOk && ctx.rootGraphNodeId !== null && (rule.qualifications ?? []).includes(ctx.rootGraphNodeId);
      if (!applies) reason = `Not for your starting point${ctx.rootGraphNodeId ? '' : ' (choose one first)'}.`;
      break;
    }
    case 'country':
      condition = 'For Malaysian students.';
      needsOrigin = ctx.originCountry === null;
      applies = ctx.stageOk && ctx.originCountry !== null && (rule.origins ?? []).includes(ctx.originCountry);
      if (!applies) reason = needsOrigin ? 'Tell us your country in Starting Point to check this.' : 'Not for your country.';
      break;
  }
  if (!ctx.stageOk) reason = 'Not offered for this stage.';
  return { rule, applies, amountMYR: amountMYR(rule.amount), amountLabel: formatWaiverAmount(rule.amount), condition, reason, needsOrigin };
}

export function evaluateInstantWaivers(ctx: InstantWaiverContext): InstantWaiverEntry[] {
  return instantWaiverRulesFor(ctx.institutionId).map((rule) => evaluateRule(rule, ctx));
}

/** Sum of the waivers that apply and the student has not opted out of. */
export function instantWaiverTotalMYR(entries: InstantWaiverEntry[], optOuts: readonly string[] | undefined): number {
  const out = new Set(optOuts ?? []);
  return entries.reduce((sum, e) => (e.applies && !out.has(e.rule.id) ? sum + e.amountMYR : sum), 0);
}

/** The student facts waivers depend on beyond the card itself. */
export interface InstantWaiverStudent {
  /** The pathway's starting qualification (root graph node id), null when none is chosen yet. */
  rootGraphNodeId: string | null;
  originCountry: PtptnOriginCountry | null;
}

export function instantWaiverStudentFor(pathway: Pathway, originCountry: PtptnOriginCountry | null): InstantWaiverStudent {
  const root = pathway.nodes[pathway.rootId];
  return { rootGraphNodeId: root && root.graphNodeId !== '__unset__' ? root.graphNodeId : null, originCountry };
}

/** The context for `graphNode` at one university (the card's own, or a row of the university list). */
export function instantWaiverContextFor(graphNode: GraphNode, institutionId: string, student: InstantWaiverStudent): InstantWaiverContext {
  return {
    institutionId,
    stageOk: stageForGraphNode(graphNode) !== null,
    fieldId: graphNode.field ?? null,
    rootGraphNodeId: student.rootGraphNodeId,
    originCountry: student.originCountry,
  };
}

/** What counts for one university: the waivers that apply and weren't opted out of (0 when no university). */
export function instantWaiverMYRAt(
  graphNode: GraphNode,
  institutionId: string | null,
  student: InstantWaiverStudent,
  optOuts: readonly string[] | undefined,
): number {
  if (!institutionId) return 0;
  return instantWaiverTotalMYR(evaluateInstantWaivers(instantWaiverContextFor(graphNode, institutionId, student)), optOuts);
}

/** Instant waivers counted for a card: 0 until it has a chosen university. */
export function instantWaiverTotalForCard(
  pathway: Pathway,
  treeNode: PathwayTreeNode,
  graphNode: GraphNode,
  originCountry: PtptnOriginCountry | null,
): number {
  return instantWaiverMYRAt(graphNode, treeNode.selectedInstitutionId, instantWaiverStudentFor(pathway, originCountry), treeNode.instantWaiverOptOuts);
}
