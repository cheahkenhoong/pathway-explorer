import { describe, expect, it } from 'vitest';
import { createPathway, pathwayReducer } from './store';
import { buildIndex } from './traversal';
import { graph } from '../data/seed';
import { pathwayTopIds } from './pathwayBranches';
import { DEFAULT_STUDENT_PROFILE_IDENTITY } from '../types/studentProfile';
import { SAMPLES } from './studentProfileMock';
import { applicationTypeFor, buildProfileView, journeyFor, resultsSummaryFrom } from './studentProfileView';
import type { ProfileInputs } from './studentProfileView';

const index = buildIndex(graph);

function withFoundation(institutionId?: string) {
  let pathway = createPathway('spm');
  pathway = pathwayReducer(pathway, {
    type: 'ADD_CHILD',
    parentId: pathway.rootId,
    graphNodeId: 'foundation-psychology',
    edgeId: 'e-spm-foundation-psychology',
  });
  const topId = pathwayTopIds(pathway)[0];
  if (institutionId) pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: topId, institutionId });
  return { pathway, topId };
}

const base = (over: Partial<ProfileInputs> = {}): ProfileInputs => ({
  identity: DEFAULT_STUDENT_PROFILE_IDENTITY,
  pathway: null,
  index,
  results: {},
  aggregates: {},
  ptptn: { originCountry: null, incomeCategory: null },
  snapshots: [],
  sampleType: 'local',
  sample: SAMPLES.local,
  ...over,
});

describe('application type', () => {
  it('is inbound for anyone from outside Malaysia, and otherwise follows where the pathway ends', () => {
    expect(applicationTypeFor('IN', 'MY')).toBe('inbound');
    expect(applicationTypeFor('MY', 'MY')).toBe('local');
    expect(applicationTypeFor('MY', 'UK')).toBe('abroad');
    expect(applicationTypeFor('MY', 'AU')).toBe('abroad');
    expect(applicationTypeFor('', null)).toBeNull();
    expect(applicationTypeFor('MY', null)).toBeNull();
  });
});

describe('journey', () => {
  it('marks the first unfinished step as current, with a visa step only for abroad and a student pass for inbound', () => {
    const progress = { explored: true, shortlisted: true, applied: false };
    const local = journeyFor('local', progress);
    expect(local.map((s) => s.state)).toEqual(['done', 'done', 'current', 'todo', 'todo']);
    expect(journeyFor('abroad', progress).map((s) => s.label)).toContain('Visa');
    expect(journeyFor('inbound', progress).map((s) => s.label)).toContain('Student pass');
    expect(local.map((s) => s.label)).not.toContain('Visa');
  });
});

describe('buildProfileView', () => {
  it('shows complete sample data, every field filled, until the student has given anything real', () => {
    const view = buildProfileView(base());
    expect(view.sample).toEqual({ identity: true, pathways: true, results: true });
    expect(view.identity.fullName).not.toBe('');
    expect(view.own.length).toBeGreaterThan(0);
    expect(view.counsellor.length).toBeGreaterThan(0);
    expect(view.type).toBe('local');
    expect(view.results?.subjectCount).toBeGreaterThan(0);
  });

  it('follows the sample type chosen: abroad has a visa step, inbound a student pass and a foreign student', () => {
    const abroad = buildProfileView(base({ sampleType: 'abroad', sample: SAMPLES.abroad }));
    expect(abroad.type).toBe('abroad');
    expect(abroad.journey.map((s) => s.label)).toContain('Visa');
    const inbound = buildProfileView(base({ sampleType: 'inbound', sample: SAMPLES.inbound }));
    expect(inbound.type).toBe('inbound');
    expect(inbound.identity.country).not.toBe('MY');
  });

  it('keeps sample figures consistent: totals, scholarships and net add up for every sample pathway', () => {
    for (const sample of Object.values(SAMPLES)) {
      for (const p of [...sample.own, ...sample.counsellor]) {
        const c = p.cost;
        expect(c.totalFeesMYR, p.name).toBe(c.grossTuitionMYR + c.ancillaryMYR);
        expect(c.netFeesMYR, p.name).toBe(c.totalFeesMYR - c.scholarshipsMYR);
        expect(c.meritMYR + c.instantWaiversMYR + c.feeWaiversMYR + c.otherScholarshipsMYR, p.name).toBe(c.scholarshipsMYR);
        expect(c.netAfterPtptnMYR, p.name).toBe(c.netFeesMYR - c.ptptnMYR);
        expect(c.stages.reduce((n, s) => n + s.netFeesMYR, 0), p.name).toBe(c.netFeesMYR);
      }
    }
  });

  it('replaces the sample pathways with the real ones once a university is chosen, with real costs', () => {
    const { pathway } = withFoundation('inst-sunway');
    const view = buildProfileView(base({ pathway }));
    expect(view.sample.pathways).toBe(false);
    expect(view.own).toHaveLength(1);
    expect(view.own[0].name).toBe('Pathway 1');
    expect(view.own[0].stages[0].university).toMatch(/sunway/i);
    expect(view.own[0].cost.totalFeesMYR).toBeGreaterThan(0);
    expect(view.counsellor).toEqual([]);
    expect(view.type).toBe('local');
  });

  it('keeps the sample while a pathway has no university yet', () => {
    const { pathway } = withFoundation();
    expect(buildProfileView(base({ pathway })).sample.pathways).toBe(true);
  });

  it('lists a counsellor’s pathway separately and marks an applied one', () => {
    let { pathway, topId } = withFoundation('inst-sunway');
    pathway = pathwayReducer(pathway, { type: 'MARK_COUNSELLOR_PATHWAY', topId });
    pathway = pathwayReducer(pathway, { type: 'SET_APPLIED_FOR_APPLICATION', pathwayTreeNodeId: topId, applied: true });
    const view = buildProfileView(base({ pathway }));
    expect(view.own).toEqual([]);
    expect(view.counsellor).toHaveLength(1);
    expect(view.counsellor[0].name).toBe('Pathway 1 (by counsellor)');
    expect(view.counsellor[0].applied).toBe(true);
    expect(view.journey.find((s) => s.id === 'apply')?.state).toBe('done');
  });

  it('uses the registered identity instead of the sample one', () => {
    const identity = { ...DEFAULT_STUDENT_PROFILE_IDENTITY, fullName: 'Real Student', country: 'SG' };
    const view = buildProfileView(base({ identity }));
    expect(view.sample.identity).toBe(false);
    expect(view.identity.fullName).toBe('Real Student');
    expect(view.type).toBe('inbound');
  });
});

describe('resultsSummaryFrom', () => {
  it('counts subjects and credits and names the best grades, and is null with nothing entered', () => {
    expect(resultsSummaryFrom({})).toBeNull();
    const summary = resultsSummaryFrom({
      spm: [
        { subject: 'Mathematics', grade: 'A' },
        { subject: 'English', grade: 'C' },
        { subject: 'Sejarah', grade: 'E' },
      ],
    });
    expect(summary).toMatchObject({ qualification: 'SPM', subjectCount: 3, credits: 2 });
    expect(summary?.best[0]).toBe('Mathematics A');
  });
});
