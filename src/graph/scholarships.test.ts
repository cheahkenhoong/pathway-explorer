import { describe, expect, it } from 'vitest';
import { createPathway, pathwayReducer } from './store';
import { scholarshipsForTreeNode, chainScholarshipValueMYR } from './scholarships';
import { buildIndex, validNextSteps } from './traversal';
import { graph } from '../data/seed';
import { instantWaiverTotalForCard } from './instantWaivers';

const index = buildIndex(graph);
const sixAPlus = Array.from({ length: 6 }, (_, i) => ({ subject: `Subject${i}`, grade: 'A+' }));

describe('graph/scholarships', () => {
  it('returns no scholarships when the preceding level has no qualifying results', () => {
    const pathway = createPathway('spm');
    const withStpm = pathwayReducer(pathway, {
      type: 'ADD_CHILD',
      parentId: pathway.rootId,
      graphNodeId: 'stpm',
      edgeId: 'e-spm-stpm',
    });
    const stpmTreeNodeId = withStpm.nodes[pathway.rootId].childrenIds[0];

    const results = scholarshipsForTreeNode(withStpm, stpmTreeNodeId, {
      spm: [{ subject: 'English', grade: 'B' }],
    });
    expect(results).toHaveLength(0);
  });

  it('qualifies for JPA and MARA once SPM has 8 A+ credits', () => {
    const pathway = createPathway('spm');
    const withStpm = pathwayReducer(pathway, {
      type: 'ADD_CHILD',
      parentId: pathway.rootId,
      graphNodeId: 'stpm',
      edgeId: 'e-spm-stpm',
    });
    const stpmTreeNodeId = withStpm.nodes[pathway.rootId].childrenIds[0];

    const spmResults = Array.from({ length: 8 }, (_, i) => ({ subject: `Subject${i}`, grade: 'A+' }));
    const results = scholarshipsForTreeNode(withStpm, stpmTreeNodeId, { spm: spmResults });

    expect(results.map((r) => r.id)).toEqual(expect.arrayContaining(['sch-jpa-preu', 'sch-mara-preu']));
  });
});

describe('chainScholarshipValueMYR', () => {
  // Sunway's real Foundation (Psychology) offering: RM23,500 gross, 12mo, PREMIUM profile.
  // 6 A+ SPM subjects hits Tier 3 (6-7A), whose waiver is 25% (PREMIUM) / 40% (VALUE).
  function pathwayWithFoundation() {
    const pathway = createPathway('spm');
    const added = pathwayReducer(pathway, {
      type: 'ADD_CHILD',
      parentId: pathway.rootId,
      graphNodeId: 'foundation-psychology',
      edgeId: 'e-spm-foundation-psychology',
    });
    // Standing in for a student who has pressed Done on the card's results box.
    return pathwayReducer(added, { type: 'CONFIRM_RESULTS', pathwayTreeNodeId: added.nodes[pathway.rootId].childrenIds[0] });
  }

  it('returns {min:0,max:0} for a chain with no applicable merit tier', () => {
    const pathway = createPathway('spm');
    const value = chainScholarshipValueMYR(pathway, index, pathway.rootId, {}, {});
    expect(value).toEqual({ min: 0, max: 0 });
  });

  it('is a range spanning PREMIUM/VALUE profiles before an institution is selected', () => {
    const pathway = pathwayWithFoundation();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    const value = chainScholarshipValueMYR(pathway, index, foundationId, { spm: sixAPlus }, {});
    expect(value.min).toBeGreaterThan(0);
    expect(value.max).toBeGreaterThan(value.min);
  });

  it('collapses to a single fixed figure once an institution is selected', () => {
    let pathway = pathwayWithFoundation();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });

    const value = chainScholarshipValueMYR(pathway, index, foundationId, { spm: sixAPlus }, {});
    // Sunway (PREMIUM) Tier 3 = 25% of RM23,500 = RM5,875 -> rounds to RM5,875 (no k-rounding in the raw value)
    expect(value.min).toBe(value.max);
    expect(value.min).toBeGreaterThan(0);
  });

  it('drops to just the instant waivers once meritScholarshipIncluded is unticked', () => {
    let pathway = pathwayWithFoundation();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });
    pathway = pathwayReducer(pathway, { type: 'SET_MERIT_SCHOLARSHIP_INCLUDED', pathwayTreeNodeId: foundationId, included: false });

    const value = chainScholarshipValueMYR(pathway, index, foundationId, { spm: sixAPlus }, {}, null);
    const node = pathway.nodes[foundationId];
    const instant = instantWaiverTotalForCard(pathway, node, index.graph.nodes[node.graphNodeId], null);
    expect(value).toEqual({ min: instant, max: instant });
  });

  it('adds any ticked Other Scholarship on top of the real merit deduction', () => {
    let pathway = pathwayWithFoundation();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });

    const withoutStack = chainScholarshipValueMYR(pathway, index, foundationId, { spm: sixAPlus }, {});

    pathway = pathwayReducer(pathway, {
      type: 'TOGGLE_SPECIAL_SCHOLARSHIP',
      pathwayTreeNodeId: foundationId,
      scholarshipId: 'sch-sports',
      amountRangeMYR: { min: 5000, max: 5000 },
    });
    const withStack = chainScholarshipValueMYR(pathway, index, foundationId, { spm: sixAPlus }, {});

    expect(withStack.min).toBe(withoutStack.min + 5000);
    expect(withStack.max).toBe(withoutStack.max + 5000);
  });

  // Regression test — chainScholarshipValueMYR used to only sum meritDeductionForNode, which
  // computeMeritTierForNode always returns null for on UK/AU node ids ('uk-degree-x'/'au-degree-x'
  // don't match the 'degree-' prefix its MY-only branches key on). So the summary bar's
  // "Scholarships you qualify for" figure silently dropped every UK/AU node's Tuition Scholarship
  // — most visible when a student built an "Add Alternative" branch into a UK/AU node while their
  // other branch was MY-based, since only the MY branch's figure ever showed a real amount.
  it('includes the UK/AU Tuition Scholarship, not just the MY merit tier', () => {
    const pathway = createPathway('uk-degree-medicine');
    const withInstitution = pathwayReducer(pathway, {
      type: 'SET_INSTITUTION',
      pathwayTreeNodeId: pathway.rootId,
      institutionId: 'uk-inst-anglia-ruskin-university',
    });

    const value = chainScholarshipValueMYR(withInstitution, index, withInstitution.rootId, {}, {});
    expect(value.min).toBe(value.max);
    expect(value.min).toBeGreaterThan(0);
  });

  it('is a range across UK/AU institutions before one is selected', () => {
    const pathway = createPathway('uk-degree-medicine');
    const value = chainScholarshipValueMYR(pathway, index, pathway.rootId, {}, {});
    expect(value.max).toBeGreaterThan(0);
  });

  it('drops the UK/AU Tuition Scholarship (leaving only instant waivers) once meritScholarshipIncluded is unticked', () => {
    let pathway = createPathway('uk-degree-medicine');
    pathway = pathwayReducer(pathway, {
      type: 'SET_INSTITUTION',
      pathwayTreeNodeId: pathway.rootId,
      institutionId: 'uk-inst-anglia-ruskin-university',
    });
    pathway = pathwayReducer(pathway, { type: 'SET_MERIT_SCHOLARSHIP_INCLUDED', pathwayTreeNodeId: pathway.rootId, included: false });

    const value = chainScholarshipValueMYR(pathway, index, pathway.rootId, {}, {}, null);
    const root = pathway.nodes[pathway.rootId];
    const instant = instantWaiverTotalForCard(pathway, root, index.graph.nodes[root.graphNodeId], null);
    expect(value).toEqual({ min: instant, max: instant });
  });

  it('sums merit scholarships across multiple stages in the chain', () => {
    let pathway = pathwayWithFoundation();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });

    const foundationOnly = chainScholarshipValueMYR(pathway, index, foundationId, { spm: sixAPlus }, {});

    const degreeEdge = validNextSteps(index, 'foundation-psychology').find((o) => o.node.id === 'degree-psychology');
    pathway = pathwayReducer(pathway, {
      type: 'ADD_CHILD',
      parentId: foundationId,
      graphNodeId: 'degree-psychology',
      edgeId: degreeEdge!.edge.id,
    });
    const degreeId = pathway.nodes[foundationId].childrenIds[0];
    pathway = pathwayReducer(pathway, { type: 'CONFIRM_RESULTS', pathwayTreeNodeId: degreeId });
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: degreeId, institutionId: 'inst-sunway' });

    const withDegree = chainScholarshipValueMYR(
      pathway,
      index,
      degreeId,
      { spm: sixAPlus },
      { 'foundation-psychology': { kind: 'cgpa', value: 3.8 } },
    );

    expect(withDegree.min).toBeGreaterThan(foundationOnly.min);
  });
});
