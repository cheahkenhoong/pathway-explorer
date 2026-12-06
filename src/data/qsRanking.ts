/**
 * The one set of QS ranking choices used wherever the app lets a student narrow or prefer universities by ranking: the university
 * list's filter, the field-search results, and the Recommended Pathways preferences. Keeping the ladder and the wording here means
 * "Top 100" means the same thing, and reads the same, on every screen.
 */

/** QS World University Rankings 2026: the university's rank must be this number or better (band ranks compare on their lower bound). */
export const QS_WORLD_LIMITS = [50, 100, 200, 500] as const;
export type QsWorldLimit = (typeof QS_WORLD_LIMITS)[number];

/** QS subject ranking (simulated data today), a shorter ladder because subject lists are shorter. */
export const QS_SUBJECT_LIMITS = [50, 100, 200] as const;

export const QS_WORLD_TITLE = 'QS World Ranking 2026';
export const QS_SUBJECT_TITLE = 'QS Subject Ranking (simulated)';
/** Shown wherever a ranking filter is on. */
export const QS_UNRANKED_NOTE = 'Universities without a ranking are left out.';

export const qsTopLabel = (limit: number) => `Top ${limit}`;
