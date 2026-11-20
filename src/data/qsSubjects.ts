import qsSubjectJson from '../pathway-data/qs/qsSubject2026.json';
import type { Dest } from '../engines/recommendTypes';

/**
 * REAL QS World University Rankings by Subject 2026 positions (published 25 March 2026), hand-collected from
 * topuniversities.com for the universities this app knows, under their exact app names. Unlike
 * pathway-data/demoSubjectRankings.json (simulated), these are sourced; a test checks every name and field id.
 */
export interface QsSubject {
  id: string;
  name: string;
  qsSlug: string;
  /** App field ids whose pathways the subject's universities show (first is the default). */
  fieldIds: string[];
  /** University name -> QS rank: a number ("86") or a band ("201-250"). */
  ranks: Record<Dest, Record<string, string>>;
}

export const QS_SUBJECT_META = qsSubjectJson.meta;
export const QS_SUBJECTS = qsSubjectJson.subjects as unknown as QsSubject[];

/** "86" -> 86, "201-250" -> 201 (bands sort by their best position). NaN when the rank does not parse. */
export function rankLowerBound(rank: string): number {
  const m = /^(\d+)(?:-(\d+))?$/.exec(rank);
  return m ? Number(m[1]) : NaN;
}

/** The subject's ranked universities in one country, best first (then by name). */
export function subjectRanking(subject: QsSubject, dest: Dest): { name: string; rank: string }[] {
  return Object.entries(subject.ranks[dest] ?? {})
    .map(([name, rank]) => ({ name, rank }))
    .sort((a, b) => rankLowerBound(a.rank) - rankLowerBound(b.rank) || a.name.localeCompare(b.name));
}

/** "#86" or "#201–250". */
export const formatQsRank = (rank: string): string => `#${rank.replace('-', '–')}`;

/** Each ranked university's best QS subject position in one country, among the subjects that cover any of `fieldIds`
 * (every subject when `fieldIds` is null). Used by the "All" views, where a university can be ranked in several subjects. */
export function bestSubjectRanks(dest: Dest, fieldIds: readonly string[] | null): Map<string, { rank: string; subject: string }> {
  const best = new Map<string, { rank: string; subject: string }>();
  for (const subject of QS_SUBJECTS) {
    if (fieldIds && !subject.fieldIds.some((id) => fieldIds.includes(id))) continue;
    for (const { name, rank } of subjectRanking(subject, dest)) {
      const current = best.get(name);
      if (!current || rankLowerBound(rank) < rankLowerBound(current.rank)) best.set(name, { rank, subject: subject.name });
    }
  }
  return best;
}
