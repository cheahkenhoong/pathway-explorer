import type { GraphIndex } from './traversal';
import { resolveRecommendedUniversity } from './recommendedUniversityMap';
import type { RecommendedDestination } from './recommendedUniversityMap';

/** One step of a resolved chain — a REAL existing graph node id (foundation-medicine,
 * uk-degree-topup-compsci, transfer-GT-A001-local, ...), plus how (if at all) an institution
 * attaches to it. Shared shape for every "pick a pre-built pathway" resolver
 * (graph/recommendedPathways.ts, graph/transferPathways.ts) so they can all funnel into the same
 * `applyRecommendedPathways` placement logic in hooks/useGraphState.ts. */
export interface ChainStep {
  graphNodeId: string;
  institution: { kind: 'real'; instId: string } | { kind: 'custom'; name: string } | { kind: 'none' };
  /** A local degree step that moves abroad part-way (placed as a transfer node under it). */
  transfer?: { targetInstitutionId: string; targetCountry: 'MY' | 'UK' | 'AU'; yearsAbroad: number };
  /** A specific course picked at this step's institution (see graph/courses.ts buildCourseId). */
  courseId?: string;
}

/** A dataset provider string that lists several interchangeable colleges rather than naming one
 * specific institution (e.g. "Taylor's College / Sunway College / HELP Academy / ...", or V3
 * Top-Up's fixed "Malaysian college — X / Y / Z / W") — confirmed by sampling both the Recommended
 * Pathways and Transfer Pathways datasets that every such string uses " / " as its separator,
 * consistently. These resolve to institution kind 'none' (left unset, exactly like a DIY card
 * before a university is picked) rather than a garbled multi-name custom institution. */
export function isGenericProvider(provider: string): boolean {
  return provider.includes(' / ');
}

/** Resolves a provider name to a real institution (when the app has real data for it AND the
 * target node genuinely offers it — confirmed via a real edge in `index`), else a plain custom
 * institution name using the dataset's own string, else 'none' for a generic/multi-college
 * listing. Shared by graph/recommendedPathways.ts and graph/transferPathways.ts — pure, with no
 * assumptions about which dataset called it beyond "a provider name string + a destination". */
export function resolveInstitution(
  provider: string,
  destination: RecommendedDestination,
  graphNodeId: string,
  index: GraphIndex,
): ChainStep['institution'] {
  if (isGenericProvider(provider)) return { kind: 'none' };
  const instId = resolveRecommendedUniversity(provider, destination);
  if (instId && index.graph.edges.some((e) => e.from === graphNodeId && e.to === instId)) {
    return { kind: 'real', instId };
  }
  return { kind: 'custom', name: provider };
}

/** The 4 Pre-U qualification names both Recommended Pathways and Transfer Pathways records use
 * (dataset-confirmed exhaustive in both) mapped to this app's own generic pre-U route ids
 * (graph/generateFieldGraph.ts's GENERIC_PREU_ROUTES) — every one of these already carries real
 * per-institution offering edges, reachable by every Malaysian student regardless of which
 * picker placed them (they're ordinary DIY-reachable nodes, not synthesized per-record). */
export const PREU_QUALIFICATION_TO_ROUTE_ID: Record<string, string> = {
  'A-Level': 'a_level',
  AUSMAT: 'ausmat',
  'SACE International': 'sace',
  MUFY: 'mufy',
};

/** A record's stage1/preU `provider` string is often a generic multi-college listing (e.g.
 * "Taylor's College / Sunway College / ...") even when the degree-granting/home university itself
 * runs that same Pre-U route on its own campus (e.g. Taylor's University really does offer
 * A-Level) — the dataset just doesn't say so explicitly. In priority order:
 * 1. Prefer the primary university itself (the degree-granting university for Recommended
 *    Pathways, the home university for Transfer Pathways), whenever it genuinely has a real
 *    offering edge for this route (checked the same way `resolveInstitution` checks everything
 *    else).
 * 2. Otherwise fall back to the dataset's own provider string, in case it already names a single
 *    real, matching institution (rare — most records list a generic multi-college string here,
 *    which resolveInstitution already treats as unresolved, see isGenericProvider).
 * 3. Otherwise — the primary university doesn't run this Pre-U track and the dataset didn't name
 *    a specific real one — automatically substitute ANOTHER real Malaysian institution that does
 *    offer this exact route, rather than leaving the card without any institution at all (and,
 *    critically, without the shared route node's own full real-institution list to pick from —
 *    see UniversitiesCoursesButton.tsx's `institutions.length === 0` gate). Picks the first such
 *    institution in the underlying graph's own edge order (stable — generated once from
 *    preu_programmes.json's own provider order, see generateFieldGraph.ts), not a random one, so
 *    the same record always resolves to the same substitute. */
export function resolvePreUInstitution(
  primaryUniversity: string,
  provider: string,
  routeId: string,
  index: GraphIndex,
): ChainStep['institution'] {
  const primaryInstId = resolveRecommendedUniversity(primaryUniversity, 'Malaysia');
  if (primaryInstId && index.graph.edges.some((e) => e.from === routeId && e.to === primaryInstId)) {
    return { kind: 'real', instId: primaryInstId };
  }
  const namedInstitution = resolveInstitution(provider, 'Malaysia', routeId, index);
  if (namedInstitution.kind === 'real') return namedInstitution;
  const substituteEdge = index.graph.edges.find((e) => e.from === routeId && e.to.startsWith('inst-'));
  if (substituteEdge) return { kind: 'real', instId: substituteEdge.to };
  return namedInstitution;
}
