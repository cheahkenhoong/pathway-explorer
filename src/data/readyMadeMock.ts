/**
 * PROTOTYPE data behind the Ready-Made Pathways buckets. None of it is sourced:
 *  - POPULAR: an editorial list of the universities students most often pick, per destination.
 *  - simulatedSubjectRank: a stand-in for QS subject rankings, derived from world rank.
 *  - PROFESSIONAL_ROUTES: indicative professional-certificate routes for the "Fastest Path" bucket.
 */
import type { Dest, UniInfo } from '../engines/recommendTypes';

/** Matched against the university name (graph institution node name). */
export const POPULAR_UNI_PATTERNS: Record<Dest, RegExp[]> = {
  MY: [/^sunway/i, /taylor/i, /^monash/i, /^apu\b|asia pacific university/i],
  UK: [
    /^university of manchester$/i,
    /^university of liverpool$/i,
    /london school of economics|\blse\b/i,
    /university college london|\bucl\b/i,
    /imperial college/i,
    /king'?s college london/i,
    /^university of warwick$/i,
  ],
  AU: [/^monash/i, /^rmit/i, /^(the )?university of melbourne/i, /^(the )?university of queensland\b/i],
};

export function isPopularUni(dest: Dest, name: string): boolean {
  return POPULAR_UNI_PATTERNS[dest].some((p) => p.test(name.trim()));
}

function hash01(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/** SIMULATED subject rank. A real (also simulated, but on file) rank wins; otherwise one is derived from
 * the world rank with a stable per-university-and-field variation. Unranked universities stay unranked. */
export function simulatedSubjectRank(uni: UniInfo, fieldId: string): number | null {
  const onFile = uni.qsSubject[fieldId];
  if (onFile != null) return onFile;
  if (uni.qsWorld == null) return null;
  return Math.max(1, Math.round(uni.qsWorld * (0.55 + 0.9 * hash01(`${uni.id}|${fieldId}`))));
}

export interface ProfessionalRoute {
  id: string;
  fieldIds: string[];
  name: string;
  body: string;
  years: number;
  costMYR: number;
  note: string;
}

/** PLACEHOLDER routes: fees and durations are indicative only. They are information cards and cannot be
 * placed on the canvas. */
export const PROFESSIONAL_ROUTES: ProfessionalRoute[] = [
  {
    id: 'acca-fast-track',
    fieldIds: ['accounting', 'business'],
    name: 'ACCA fast-track',
    body: 'ACCA',
    years: 3,
    costMYR: 38000,
    note: 'Knowledge-paper exemptions with a recognised diploma; ends in a professional qualification',
  },
  {
    id: 'cima-pathway',
    fieldIds: ['accounting', 'business', 'economics'],
    name: 'CIMA professional pathway',
    body: 'CIMA',
    years: 3.5,
    costMYR: 42000,
    note: 'Management accounting route; study while working',
  },
  {
    id: 'actuarial-exams',
    fieldIds: ['actuarial'],
    name: 'Actuarial professional exams',
    body: 'SOA / IFoA',
    years: 4,
    costMYR: 30000,
    note: 'Exam-led route; a degree is usually still needed to progress',
  },
];

export function professionalRoutesFor(fieldId: string): ProfessionalRoute[] {
  return PROFESSIONAL_ROUTES.filter((r) => r.fieldIds.includes(fieldId));
}
