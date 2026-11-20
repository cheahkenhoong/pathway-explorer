import type { GraphIndex } from './traversal';
import { RECOMMENDED_FIELD_MAP } from './recommendedFieldMap';
import type { RecommendedDestination } from './recommendedUniversityMap';
import { PREU_QUALIFICATION_TO_ROUTE_ID, resolveInstitution, resolvePreUInstitution } from './resolveProviderInstitution';
import type { ChainStep } from './resolveProviderInstitution';
import pathwaysJson from '../pathway-data/recommended/pathways.json';

export type { ChainStep } from './resolveProviderInstitution';

/** One row of src/pathway-data/recommended/pathways.json. */
export interface RecommendedPathwayRecord {
  id: string;
  fieldOfStudyId: string;
  fieldOfStudy: string;
  destination: RecommendedDestination;
  set: string;
  slot: number;
  tier: 'Premium' | 'Balanced' | 'Value';
  universityId: string;
  university: string;
  variation: 'V1' | 'V2' | 'V3' | 'V4';
  variationName: string;
  stage1: { qualification: string; provider: string; years: number } | null;
  stage2: { award: string; provider: string; years: number };
  totalYears: number;
  note: string;
  verified: boolean;
}

/** One shortlist's university order/tiers for a given field+destination+set — see
 * PATHWAYS_SPEC.md: "5 interchangeable shortlists per field+destination, serve one at random." */
export interface RecommendedSet {
  fieldOfStudyId: string;
  destination: RecommendedDestination;
  set: string;
  universities: { slot: number; tier: 'Premium' | 'Balanced' | 'Value'; university: string; universityId: string }[];
}

export const recommendedPathways = pathwaysJson.pathways as RecommendedPathwayRecord[];
export const recommendedFieldsOfStudy = pathwaysJson.fieldsOfStudy as { id: string; name: string }[];
export const recommendedSets = pathwaysJson.recommendationSets as RecommendedSet[];
export const recommendedMeta = pathwaysJson.meta;

/** Picks one random set's worth of pathway records for a field+destination (per the source
 * dataset's own "serve one at random" guidance), grouped by university in shortlist order. */
export function pickRecommendedShortlist(
  fieldOfStudyId: string,
  destination: RecommendedDestination,
): { university: string; universityId: string; tier: 'Premium' | 'Balanced' | 'Value'; records: RecommendedPathwayRecord[] }[] {
  const candidateSets = recommendedSets.filter((s) => s.fieldOfStudyId === fieldOfStudyId && s.destination === destination);
  if (candidateSets.length === 0) return [];
  const chosen = candidateSets[Math.floor(Math.random() * candidateSets.length)];
  return chosen.universities.map((u) => ({
    university: u.university,
    universityId: u.universityId,
    tier: u.tier,
    records: recommendedPathways.filter(
      (p) =>
        p.fieldOfStudyId === fieldOfStudyId &&
        p.destination === destination &&
        p.set === chosen.set &&
        p.universityId === u.universityId,
    ),
  }));
}

function nodeExists(graphNodeId: string, index: GraphIndex): boolean {
  return Boolean(index.graph.nodes[graphNodeId]);
}

/** The app-side prefix for a destination's field-scoped node ids — bare for Malaysia (e.g.
 * `degree-medicine`), `uk-`/`au-` prefixed otherwise (`uk-degree-medicine`). */
function destPrefix(destination: RecommendedDestination): string {
  return destination === 'Malaysia' ? '' : destination === 'UK' ? 'uk-' : 'au-';
}

export interface ResolveRecommendedChainOptions {
  /** True when the student already has a real Pre-U node as their pathway root (see
   * RecommendedPathwaysModal.tsx's isExistingPreURoot) — V2's chain then omits its own Pre-U step
   * entirely (just the Degree) rather than grafting a second, redundant Pre-U node on top of the
   * one the student is already on. Ignored by every other variation. */
  skipPreUStage?: boolean;
}

/**
 * Resolves one Recommended Pathways record into the chain of REAL existing graph nodes it maps
 * onto, or null when this field/destination/variation combination has no home in this app's
 * generated graph (filtered out of the shortlist entirely — see PATHWAYS_SPEC.md's own variation
 * table and this session's confirmed scoping: V4 excluded for Malaysia culinary, natural
 * per-field gaps for UK Top-Up/Navitas).
 */
export function resolveRecommendedChain(
  record: RecommendedPathwayRecord,
  index: GraphIndex,
  options?: ResolveRecommendedChainOptions,
): ChainStep[] | null {
  const field = RECOMMENDED_FIELD_MAP[record.fieldOfStudyId];
  if (!field) return null;
  const destination = record.destination;
  const prefix = destPrefix(destination);
  const degreeId = `${prefix}degree-${field}`;

  switch (record.variation) {
    case 'V1': {
      const foundationId = `${prefix}foundation-${field}`;
      if (!record.stage1 || !nodeExists(foundationId, index) || !nodeExists(degreeId, index)) return null;
      return [
        { graphNodeId: foundationId, institution: resolveInstitution(record.stage1.provider, destination, foundationId, index) },
        { graphNodeId: degreeId, institution: resolveInstitution(record.stage2.provider, destination, degreeId, index) },
      ];
    }

    case 'V2': {
      if (!record.stage1 || !nodeExists(degreeId, index)) return null;
      const degreeStep = { graphNodeId: degreeId, institution: resolveInstitution(record.stage2.provider, destination, degreeId, index) };
      // The student is already on a real Pre-U node (their pathway root) — attach just the
      // Degree, skipping this record's own Pre-U stage entirely rather than grafting a second,
      // redundant Pre-U node on top of the one they're already on. No need to resolve a route id
      // for the dropped step, so this works even for the 5 of 9 Pre-U route ids
      // PREU_QUALIFICATION_TO_ROUTE_ID doesn't cover (it only maps the 4 qualification names the
      // dataset itself ever uses for stage1, which is unrelated to which Pre-U the student is
      // actually on here).
      if (options?.skipPreUStage) return [degreeStep];
      const routeId = PREU_QUALIFICATION_TO_ROUTE_ID[record.stage1.qualification];
      if (!routeId || !nodeExists(routeId, index)) return null;
      // The Pre-U stage is always studied in Malaysia regardless of destination — its institution
      // (when named at all) is matched against the MY map, not the destination's. Prefers the
      // degree-granting university itself when it genuinely offers this same Pre-U route (see
      // resolvePreUInstitution's doc comment) over the dataset's own stage1.provider string.
      return [
        {
          graphNodeId: routeId,
          institution: resolvePreUInstitution(record.university, record.stage1.provider, routeId, index),
        },
        degreeStep,
      ];
    }

    case 'V3': {
      if (!record.stage1) return null;
      if (destination === 'Malaysia') {
        const diplomaId = `${prefix}diploma-${field}`;
        if (!nodeExists(diplomaId, index) || !nodeExists(degreeId, index)) return null;
        return [
          { graphNodeId: diplomaId, institution: resolveInstitution(record.stage1.provider, destination, diplomaId, index) },
          { graphNodeId: degreeId, institution: resolveInstitution(record.stage2.provider, destination, degreeId, index) },
        ];
      }
      if (destination === 'UK') {
        const diplomaId = `diploma-${field}`;
        const topupId = `uk-degree-topup-${field}`;
        if (!nodeExists(diplomaId, index) || !nodeExists(topupId, index)) return null;
        // Confirmed via sampling: every UK V3 stage1 provider is the same fixed multi-college
        // listing, never a single real institution — always unset, never a custom-text fallback.
        return [
          { graphNodeId: diplomaId, institution: { kind: 'none' } },
          { graphNodeId: topupId, institution: resolveInstitution(record.stage2.provider, destination, topupId, index) },
        ];
      }
      return null; // No Top-Up concept for Australia (generateAuFieldGraph.ts confirmed).
    }

    case 'V4': {
      if (destination === 'Malaysia') {
        // Only Accounting has a real home (this session's ACCA feature) — see acca.ts's new
        // spm->acca-direct edge, added specifically for this. Culinary's "Professional
        // Certification" has no equivalent node in this app and is excluded.
        if (field !== 'accounting') return null;
        const accaId = 'acca-direct';
        if (!nodeExists(accaId, index)) return null;
        return [{ graphNodeId: accaId, institution: resolveInstitution(record.stage2.provider, destination, accaId, index) }];
      }
      // Overseas: Navitas Pathway + Degree — naturally filtered to fields/universities the app's
      // own generated graph actually models (NAVITAS_EXCLUDED_FIELD_IDS, real partner coverage),
      // via the plain node-existence + real-edge checks already used everywhere above — no need
      // to duplicate that exclusion list here.
      if (!record.stage1) return null;
      const navitasFoundationId = `${prefix}foundation-navitas`;
      const navitasDegreeId = `${prefix}degree-navitas-${field}`;
      if (!nodeExists(navitasFoundationId, index) || !nodeExists(navitasDegreeId, index)) return null;
      return [
        { graphNodeId: navitasFoundationId, institution: resolveInstitution(record.stage1.provider, destination, navitasFoundationId, index) },
        { graphNodeId: navitasDegreeId, institution: resolveInstitution(record.stage2.provider, destination, navitasDegreeId, index) },
      ];
    }

    default:
      return null;
  }
}
