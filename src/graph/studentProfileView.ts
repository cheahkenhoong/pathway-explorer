/**
 * What the Student Profile shows, put together from the app's real data (the registered identity, the student workspace's pathways,
 * entered results, saved pathways) or, while there is nothing real yet, from the sample data in studentProfileMock.ts. Pure and free of
 * React so it can be tested: the panel only draws what this returns.
 */
import type { Country } from '../types/graph';
import type { Pathway, PathwayTreeNode } from '../types/pathway';
import type { GraphIndex } from './traversal';
import type { LeveledAggregateResults, LeveledResults } from '../types/eligibility';
import type { PtptnSettings } from '../engines/ptptn';
import type { SavedPathwaySnapshot } from '../types/savedPathway';
import type { StudentProfileIdentity } from '../types/studentProfile';
import { activePathwayChildId, chainFromTop, isCounsellorPathway, pathwayLabelFor, pathwayTopIds } from './pathwayBranches';
import { computeChainSummary } from './summary';
import { computeCostSummary } from './costSummary';
import { resolvedCourseNameFor, stageTypeLabel } from './buildSavedPathwaySnapshot';
import { formatDuration } from '../utils/format';
import { letterGradeRank } from '../engines/grades';

export type ApplicationType = 'local' | 'abroad' | 'inbound';

export interface ProfileStage {
  /** "Foundation", "Bachelor's", … */
  levelLabel: string;
  university: string | null;
  course: string;
  country: Country;
}

export interface ProfileCostStage {
  label: string;
  university: string | null;
  totalFeesMYR: number;
  scholarshipsMYR: number;
  netFeesMYR: number;
}

export interface ProfileCost {
  stages: ProfileCostStage[];
  grossTuitionMYR: number;
  ancillaryMYR: number;
  totalFeesMYR: number;
  meritMYR: number;
  instantWaiversMYR: number;
  feeWaiversMYR: number;
  otherScholarshipsMYR: number;
  scholarshipsMYR: number;
  netFeesMYR: number;
  ptptnMYR: number;
  netAfterPtptnMYR: number;
  /** Stages still waiting for a university, left out of the totals. */
  unpricedCount: number;
}

export interface ProfilePathway {
  id: string;
  name: string;
  byCounsellor: boolean;
  /** Where the pathway ends up (its last stage). */
  country: Country;
  stages: ProfileStage[];
  durationLabel: string;
  applied: boolean;
  saved: boolean;
  cost: ProfileCost;
}

export type JourneyState = 'done' | 'current' | 'todo';
export interface JourneyStop {
  id: string;
  label: string;
  state: JourneyState;
}

export interface ResultsSummary {
  qualification: string;
  subjectCount: number;
  /** Subjects at credit (C) or better; null where the qualification is not graded in letters. */
  credits: number | null;
  best: string[];
}

export interface ProfileView {
  /** Whether sample data is being shown instead of the student's own. */
  sample: { identity: boolean; pathways: boolean; results: boolean };
  identity: StudentProfileIdentity;
  type: ApplicationType | null;
  journey: JourneyStop[];
  own: ProfilePathway[];
  counsellor: ProfilePathway[];
  results: ResultsSummary | null;
}

const COUNTRY_OF: Record<Country, ProfilePathway['country']> = { MY: 'MY', UK: 'UK', AU: 'AU' };

export function applicationTypeFor(identityCountry: string, headlineCountry: Country | null): ApplicationType | null {
  if (identityCountry !== '' && identityCountry !== 'MY') return 'inbound';
  if (!headlineCountry) return null;
  return headlineCountry === 'MY' ? 'local' : 'abroad';
}

/** The steps from first look to enrolling. Going abroad adds a visa step; coming in from abroad adds a student-pass step. */
export function journeyFor(
  type: ApplicationType | null,
  progress: { explored: boolean; shortlisted: boolean; applied: boolean; offer?: boolean; visa?: boolean; enrolled?: boolean },
): JourneyStop[] {
  const stops: { id: string; label: string; done: boolean }[] = [
    { id: 'explore', label: 'Exploring', done: progress.explored },
    { id: 'shortlist', label: 'Shortlisted', done: progress.shortlisted },
    { id: 'apply', label: 'Applied', done: progress.applied },
    { id: 'offer', label: 'Offer', done: progress.offer === true },
  ];
  if (type === 'abroad') stops.push({ id: 'visa', label: 'Visa', done: progress.visa === true });
  if (type === 'inbound') stops.push({ id: 'visa', label: 'Student pass', done: progress.visa === true });
  stops.push({ id: 'enrolled', label: 'Enrolled', done: progress.enrolled === true });
  const firstOpen = stops.findIndex((s) => !s.done);
  return stops.map((s, i): JourneyStop => ({ id: s.id, label: s.label, state: s.done ? 'done' : i === firstOpen ? 'current' : 'todo' }));
}

function universityOf(node: PathwayTreeNode, index: GraphIndex): string | null {
  if (node.customInstitutionName) return node.customInstitutionName;
  const id = node.selectedInstitutionId ?? node.transfer?.targetInstitutionId ?? null;
  return id ? (index.graph.nodes[id]?.name ?? null) : null;
}

function stagesOf(pathway: Pathway, index: GraphIndex, topId: string): ProfileStage[] {
  return chainFromTop(pathway, topId).flatMap((node): ProfileStage[] => {
    const graphNode = index.graph.nodes[node.graphNodeId];
    if (!graphNode) return [];
    return [
      {
        levelLabel: stageTypeLabel(graphNode),
        university: universityOf(node, index),
        course: resolvedCourseNameFor(node, graphNode, index) ?? graphNode.name,
        country: graphNode.countryDestination,
      },
    ];
  });
}

function costOf(
  pathway: Pathway,
  index: GraphIndex,
  leafId: string,
  results: LeveledResults,
  aggregates: LeveledAggregateResults,
  ptptn: PtptnSettings,
): ProfileCost {
  const summary = computeCostSummary(pathway, index, leafId, results, aggregates, ptptn);
  const sum = (pick: (s: (typeof summary.stages)[number]) => number) => summary.stages.reduce((n, s) => n + pick(s), 0);
  return {
    stages: summary.stages.map((s) => ({
      label: s.course,
      university: s.university,
      totalFeesMYR: s.totalFeesMYR,
      scholarshipsMYR: s.totalScholarshipsMYR,
      netFeesMYR: s.netFeesMYR,
    })),
    grossTuitionMYR: summary.totals.grossTuitionMYR,
    ancillaryMYR: summary.totals.ancillaryMYR,
    totalFeesMYR: summary.totals.totalFeesMYR,
    meritMYR: sum((s) => s.meritMYR),
    instantWaiversMYR: sum((s) => s.instantWaiversMYR),
    feeWaiversMYR: sum((s) => s.feeWaiversMYR),
    otherScholarshipsMYR: sum((s) => s.otherScholarshipsMYR),
    scholarshipsMYR: summary.totals.scholarshipsMYR,
    netFeesMYR: summary.totals.netFeesMYR,
    ptptnMYR: summary.totals.ptptnMYR,
    netAfterPtptnMYR: summary.totals.netAfterPtptnMYR,
    unpricedCount: summary.unpricedCount,
  };
}

/** Every pathway on the student's canvas: their own first, then the ones their counsellor added. */
export function profilePathwaysFrom(
  pathway: Pathway,
  index: GraphIndex,
  results: LeveledResults,
  aggregates: LeveledAggregateResults,
  ptptn: PtptnSettings,
  snapshots: SavedPathwaySnapshot[],
): ProfilePathway[] {
  return pathwayTopIds(pathway).flatMap((topId): ProfilePathway[] => {
    const chain = chainFromTop(pathway, topId);
    const leaf = chain[chain.length - 1];
    if (!leaf) return [];
    const stages = stagesOf(pathway, index, topId);
    if (stages.length === 0) return [];
    const summary = computeChainSummary(pathway, index, leaf.id, 0);
    return [
      {
        id: topId,
        name: pathwayLabelFor(pathway, topId),
        byCounsellor: isCounsellorPathway(pathway, topId),
        country: COUNTRY_OF[stages[stages.length - 1].country],
        stages,
        durationLabel: formatDuration(summary.totalDurationMonths),
        applied: chain.some((n) => n.appliedForApplication === true),
        saved: snapshots.some((s) => s.source?.pathwayTopId === topId),
        cost: costOf(pathway, index, leaf.id, results, aggregates, ptptn),
      },
    ];
  });
}

/** A pathway counts as the student's own work once a university has been chosen somewhere in it. */
export const hasChosenUniversity = (p: ProfilePathway): boolean => p.stages.some((s) => s.university !== null);

export function resultsSummaryFrom(resultsByLevel: LeveledResults): ResultsSummary | null {
  const level = Object.keys(resultsByLevel).find((k) => (resultsByLevel[k] ?? []).length > 0);
  if (!level) return null;
  const results = resultsByLevel[level];
  const ranked = results.map((r) => ({ r, rank: letterGradeRank(r.grade) }));
  const lettered = ranked.every((x) => x.rank >= 0);
  const creditRank = letterGradeRank('C');
  const best = [...ranked].sort((a, b) => b.rank - a.rank).slice(0, 3).map((x) => `${x.r.subject} ${x.r.grade}`);
  return {
    qualification: level.toUpperCase(),
    subjectCount: results.length,
    credits: lettered ? ranked.filter((x) => x.rank >= creditRank).length : null,
    best,
  };
}

export interface ProfileInputs {
  identity: StudentProfileIdentity;
  pathway: Pathway | null;
  index: GraphIndex | null;
  results: LeveledResults;
  aggregates: LeveledAggregateResults;
  ptptn: PtptnSettings;
  snapshots: SavedPathwaySnapshot[];
  /** The sample the panel is showing while there is no real data; ignored once the student has real data. */
  sampleType: ApplicationType;
  sample: SampleProfile;
}

export interface SampleProfile {
  identity: StudentProfileIdentity;
  own: ProfilePathway[];
  counsellor: ProfilePathway[];
  progress: Parameters<typeof journeyFor>[1];
  results: ResultsSummary;
}

/** The profile: the student's own data wherever they have started to give it, sample data for the rest. */
export function buildProfileView(input: ProfileInputs): ProfileView {
  const realIdentity = input.identity.fullName !== '';
  const real =
    input.pathway && input.index
      ? profilePathwaysFrom(input.pathway, input.index, input.results, input.aggregates, input.ptptn, input.snapshots)
      : [];
  const realPathways = real.some(hasChosenUniversity);
  const realResults = resultsSummaryFrom(input.results);

  const identity = realIdentity ? input.identity : input.sample.identity;
  const own = realPathways ? real.filter((p) => !p.byCounsellor) : input.sample.own;
  const counsellor = realPathways ? real.filter((p) => p.byCounsellor) : input.sample.counsellor;

  const all = [...own, ...counsellor];
  const activeId = input.pathway ? activePathwayChildId(input.pathway) : null;
  const headline = all.find((p) => p.applied) ?? all.find((p) => p.id === activeId) ?? own[0] ?? all[0] ?? null;
  const type = realPathways || realIdentity ? applicationTypeFor(identity.country, headline?.country ?? null) : input.sampleType;

  const progress = realPathways
    ? {
        explored: true,
        shortlisted: input.snapshots.length > 0 || all.some(hasChosenUniversity),
        applied: all.some((p) => p.applied),
      }
    : input.sample.progress;

  return {
    sample: { identity: !realIdentity, pathways: !realPathways, results: realResults === null },
    identity,
    type,
    journey: journeyFor(type, progress),
    own,
    counsellor,
    results: realResults ?? input.sample.results,
  };
}
