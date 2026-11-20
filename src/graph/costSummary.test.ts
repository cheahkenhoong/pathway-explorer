import { describe, expect, it } from 'vitest';
import { createPathway, pathwayReducer } from './store';
import { computeCostSummary, splitAcrossYears } from './costSummary';
import { buildIndex } from './traversal';
import { mergeSyntheticTransfers } from './syntheticTransfers';
import type { Pathway, PathwayTreeNode } from '../types/pathway';
import { graph } from '../data/seed';

const index = buildIndex(graph);
const sixAPlus = Array.from({ length: 6 }, (_, i) => ({ subject: `Subject${i}`, grade: 'A+' }));
const noPtptn = { originCountry: null, incomeCategory: null } as const;
const ptptnStr = { originCountry: 'MY', incomeCategory: 'str' } as const;

function foundationPathway(withInstitution: boolean, institutionId = 'inst-sunway') {
  const pathway = createPathway('spm');
  let next = pathwayReducer(pathway, {
    type: 'ADD_CHILD',
    parentId: pathway.rootId,
    graphNodeId: 'foundation-psychology',
    edgeId: 'e-spm-foundation-psychology',
  });
  const id = next.nodes[pathway.rootId].childrenIds[0];
  next = pathwayReducer(next, { type: 'CONFIRM_RESULTS', pathwayTreeNodeId: id });
  if (withInstitution) next = pathwayReducer(next, { type: 'SET_INSTITUTION', pathwayTreeNodeId: id, institutionId });
  return { pathway: next, id };
}

describe('computeCostSummary', () => {
  it('has no stages for a bare starting card', () => {
    const pathway = createPathway('spm');
    const summary = computeCostSummary(pathway, index, pathway.rootId, {}, {}, noPtptn);
    expect(summary.stages).toHaveLength(0);
    expect(summary.totals.netFeesMYR).toBe(0);
  });

  it('prices Monash Foundation (Science track) with a fixed fee once Monash is chosen', () => {
    const pathway = createPathway('spm');
    let next = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: pathway.rootId, graphNodeId: 'foundation-science-track', edgeId: 'e-spm-foundation-science-track' });
    const id = next.nodes[pathway.rootId].childrenIds[0];
    next = pathwayReducer(next, { type: 'SET_INSTITUTION', pathwayTreeNodeId: id, institutionId: 'inst-monash' });
    const summary = computeCostSummary(next, index, id, { spm: sixAPlus }, {}, noPtptn);
    const stage = summary.stages[0];
    expect(stage.university).toBe('Monash University Malaysia');
    expect(stage.priced).toBe(true);
    expect(stage.notes).not.toContain('choose-university');
    expect(stage.grossTuitionMYR).toBeGreaterThanOrEqual(11000);
    expect(stage.grossTuitionMYR).toBeLessThanOrEqual(39000);
    expect(summary.unpricedCount).toBe(0);
  });

  it('leaves a stage unpriced until a university is chosen', () => {
    const { pathway, id } = foundationPathway(false);
    const summary = computeCostSummary(pathway, index, id, { spm: sixAPlus }, {}, noPtptn);
    expect(summary.stages).toHaveLength(1);
    expect(summary.stages[0].priced).toBe(false);
    expect(summary.stages[0].notes).toContain('choose-university');
    expect(summary.unpricedCount).toBe(1);
    expect(summary.totals.totalFeesMYR).toBe(0);
  });

  it('adds up gross, ancillary, merit scholarship and net once a university is chosen', () => {
    const { pathway, id } = foundationPathway(true);
    const summary = computeCostSummary(pathway, index, id, { spm: sixAPlus }, {}, noPtptn);
    const stage = summary.stages[0];
    expect(stage.priced).toBe(true);
    expect(stage.university).toMatch(/sunway/i);
    expect(stage.grossTuitionMYR).toBeGreaterThan(0);
    expect(stage.ancillaryMYR).toBeGreaterThan(0);
    expect(stage.totalFeesMYR).toBe(stage.grossTuitionMYR + stage.ancillaryMYR);
    expect(stage.meritMYR).toBeGreaterThan(0);
    expect(stage.netFeesMYR).toBe(stage.totalFeesMYR - stage.totalScholarshipsMYR);
    expect(summary.totals.netFeesMYR).toBe(stage.netFeesMYR);
  });

  it('drops the merit scholarship when its include box is unticked', () => {
    const { pathway, id } = foundationPathway(true);
    const off = pathwayReducer(pathway, { type: 'SET_MERIT_SCHOLARSHIP_INCLUDED', pathwayTreeNodeId: id, included: false });
    const on = computeCostSummary(pathway, index, id, { spm: sixAPlus }, {}, noPtptn).stages[0];
    const unticked = computeCostSummary(off, index, id, { spm: sixAPlus }, {}, noPtptn).stages[0];
    expect(unticked.meritMYR).toBe(0);
    expect(unticked.netFeesMYR).toBe(on.netFeesMYR + on.meritMYR);
  });

  it('counts a ticked other scholarship against the net fee', () => {
    const { pathway, id } = foundationPathway(true);
    const before = computeCostSummary(pathway, index, id, { spm: sixAPlus }, {}, noPtptn).stages[0];
    const ticked = pathwayReducer(pathway, {
      type: 'TOGGLE_SPECIAL_SCHOLARSHIP',
      pathwayTreeNodeId: id,
      scholarshipId: 'special-sports-national',
      amountRangeMYR: { min: 5000, max: 5000 },
    });
    const after = computeCostSummary(ticked, index, id, { spm: sixAPlus }, {}, noPtptn).stages[0];
    expect(after.otherScholarshipsMYR).toBe(5000);
    expect(after.netFeesMYR).toBe(before.netFeesMYR - 5000);
  });

  it('subtracts the PTPTN loan only while it is ticked, and flags a missing status', () => {
    const { pathway, id } = foundationPathway(true, 'inst-inti');
    const unknown = computeCostSummary(pathway, index, id, { spm: sixAPlus }, {}, { originCountry: 'MY', incomeCategory: null }).stages[0];
    expect(unknown.notes).toContain('ptptn-needs-status');
    expect(unknown.ptptnMYR).toBe(0);

    const withLoan = computeCostSummary(pathway, index, id, { spm: sixAPlus }, {}, ptptnStr).stages[0];
    expect(withLoan.hasPtptn).toBe(true);
    expect(withLoan.ptptnMYR).toBeGreaterThan(0);
    expect(withLoan.netAfterPtptnMYR).toBe(withLoan.netFeesMYR - withLoan.ptptnMYR);

    const off = pathwayReducer(pathway, { type: 'SET_PTPTN_LOAN_INCLUDED', pathwayTreeNodeId: id, included: false });
    const without = computeCostSummary(off, index, id, { spm: sixAPlus }, {}, ptptnStr).stages[0];
    expect(without.ptptnMYR).toBe(0);
    expect(without.netAfterPtptnMYR).toBe(without.netFeesMYR);
  });

  it('sums every stage of a longer pathway into the grand totals', () => {
    const { pathway, id } = foundationPathway(true);
    const degreeStep = index.graph.edges.find((e) => e.from === 'foundation-psychology' && e.to.startsWith('degree-'));
    expect(degreeStep).toBeDefined();
    if (!degreeStep) return;
    const extended = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: id, graphNodeId: degreeStep.to, edgeId: degreeStep.id });
    const leaf = extended.nodes[id].childrenIds[0];
    const withUni = pathwayReducer(extended, { type: 'SET_INSTITUTION', pathwayTreeNodeId: leaf, institutionId: 'inst-sunway' });
    const summary = computeCostSummary(withUni, index, leaf, { spm: sixAPlus }, {}, noPtptn);
    expect(summary.stages.length).toBe(2);
    expect(summary.totals.totalFeesMYR).toBe(summary.stages[0].totalFeesMYR + summary.stages[1].totalFeesMYR);
    expect(summary.totals.netFeesMYR).toBe(summary.stages[0].netFeesMYR + summary.stages[1].netFeesMYR);
  });

  // Regression: a transfer stage (the UK remainder of a 2+2) has no institution picked on its own card, so it used to read
  // as "choose a university" and drop out of the totals even though its card shows a fee.
  it('prices a transfer stage from its target university and the offering on its incoming edge', () => {
    const base = (id: string, o: Partial<PathwayTreeNode>): PathwayTreeNode => ({
      id, graphNodeId: id, parentId: null, edgeId: null, childrenIds: [], collapsed: false, minimized: false, source: 'manual',
      selectedInstitutionId: null, customInstitutionName: null, selectedCourseId: null, transfer: null,
      meritScholarshipIncluded: true, ptptnLoanIncluded: true, otherScholarshipsIncluded: true, feeWaiversIncluded: true,
      specialScholarshipSelections: {}, note: '', verified: false, appliedForApplication: false, ...o,
    });
    const nodes = [
      base('a', { graphNodeId: 'spm', childrenIds: ['b'] }),
      base('b', { graphNodeId: 'degree-engineering', parentId: 'a', childrenIds: ['c'], selectedInstitutionId: 'inst-southampton' }),
      base('c', {
        graphNodeId: 'synth-node-c', parentId: 'b', edgeId: 'synth-edge-c',
        transfer: { origin: 'official', targetInstitutionId: 'uk-inst-university-of-southampton', targetCountry: 'UK', yearsAbroad: 2 },
      }),
    ];
    const pathway: Pathway = {
      id: 'p', name: 't', rootId: 'a', nodes: Object.fromEntries(nodes.map((n) => [n.id, n])),
      countryOrigin: 'MY', countryDestination: 'MY', createdAt: '', lastModified: '',
    };
    const merged = mergeSyntheticTransfers(pathway, index);
    const summary = computeCostSummary(pathway, merged, 'c', {}, {}, noPtptn);
    expect(summary.stages).toHaveLength(2);
    const abroad = summary.stages[1];
    expect(abroad.priced).toBe(true);
    expect(abroad.university).toMatch(/southampton/i);
    expect(abroad.grossTuitionMYR).toBeGreaterThan(0);
    expect(summary.unpricedCount).toBe(0);
  });
});

describe('splitAcrossYears', () => {
  it('splits a 3-year stage evenly and the years add back to the total', () => {
    const years = splitAcrossYears(36, 100000, 70000);
    expect(years.map((y) => y.netFeesMYR)).toEqual([33333, 33333, 33334]);
    expect(years.reduce((t, y) => t + y.netAfterPtptnMYR, 0)).toBe(70000);
    expect(years.map((y) => y.months)).toEqual([12, 12, 12]);
  });
  it('weights a part-year by its months', () => {
    const years = splitAcrossYears(18, 9000, 9000);
    expect(years.map((y) => [y.months, y.netFeesMYR])).toEqual([[12, 6000], [6, 3000]]);
  });
  it('gives a one-year stage a single year, and nothing for no duration', () => {
    expect(splitAcrossYears(12, 5000, 5000)).toHaveLength(1);
    expect(splitAcrossYears(0, 5000, 5000)).toEqual([]);
  });
});
