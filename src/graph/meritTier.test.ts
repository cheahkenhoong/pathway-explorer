import { describe, expect, it } from 'vitest';
import { computeMeritTierForNode, levelFeedsAMeritScholarship } from './meritTier';
import { createPathway, pathwayReducer } from './store';
import { buildIndex, validNextSteps } from './traversal';
import { graph } from '../data/seed';

const index = buildIndex(graph);
const sixAPlus = Array.from({ length: 6 }, (_, i) => ({ subject: `Subject${i}`, grade: 'A+' }));
const fiveA1 = Array.from({ length: 5 }, (_, i) => ({ subject: `Subject${i}`, grade: 'A1' }));

function addChild(pathwayIn: ReturnType<typeof createPathway>, parentId: string, graphNodeId: string) {
  const parentGraphNodeId = pathwayIn.nodes[parentId].graphNodeId;
  const option = validNextSteps(index, parentGraphNodeId).find((o) => o.node.id === graphNodeId);
  if (!option) throw new Error(`no edge from ${parentGraphNodeId} to ${graphNodeId}`);
  const added = pathwayReducer(pathwayIn, {
    type: 'ADD_CHILD',
    parentId,
    graphNodeId,
    edgeId: option.edge.id,
  });
  const childId = added.nodes[parentId].childrenIds[added.nodes[parentId].childrenIds.length - 1];
  // These tests supply results directly, standing in for a student who has pressed Done on the card's results box.
  const pathway = pathwayReducer(added, { type: 'CONFIRM_RESULTS', pathwayTreeNodeId: childId });
  return { pathway, childId };
}

describe('computeMeritTierForNode — STPM/Matrikulasi/UEC now recognised (per user directive reversing the prior exclusion)', () => {
  it('STPM feeds a real merit tier into Degree', () => {
    let pathway = createPathway('spm');
    const stpm = addChild(pathway, pathway.rootId, 'stpm');
    pathway = stpm.pathway;
    const degree = addChild(pathway, stpm.childId, 'degree-psychology');

    const info = computeMeritTierForNode(degree.pathway, index, degree.childId, {}, { stpm: { kind: 'cgpa', value: 3.95 } });
    expect(info).not.toBeNull();
    expect(info!.qualificationLabel).toBe('STPM');
    expect(info!.tier).toBe('T1');
    expect(info!.excluded).toBe(false);
  });

  it('Matrikulasi feeds a real merit tier into Degree', () => {
    let pathway = createPathway('spm');
    const matrik = addChild(pathway, pathway.rootId, 'matrikulasi');
    pathway = matrik.pathway;
    const degree = addChild(pathway, matrik.childId, 'degree-psychology');

    const info = computeMeritTierForNode(degree.pathway, index, degree.childId, {}, { matrikulasi: { kind: 'cgpa', value: 3.5 } });
    expect(info).not.toBeNull();
    expect(info!.qualificationLabel).toBe('Matrikulasi (MOE)');
    expect(info!.tier).toBe('T3');
  });

  it("UEC feeds a real merit tier into Degree, derived from a count of A1 subjects (not misread as a CGPA)", () => {
    let pathway = createPathway('spm');
    const uec = addChild(pathway, pathway.rootId, 'uec');
    pathway = uec.pathway;
    const degree = addChild(pathway, uec.childId, 'degree-psychology');

    const info = computeMeritTierForNode(degree.pathway, index, degree.childId, { uec: fiveA1 }, {});
    expect(info).not.toBeNull();
    expect(info!.qualificationLabel).toBe('UEC (Senior)');
    expect(info!.tier).toBe('T1');
  });

  it(
    "SPM results do NOT show a merit tier on STPM/UEC/Matrikulasi's own card — they're government routes with no " +
      'private-institution tuition waiver of their own (only the Pre-U-→-Degree direction above applies)',
    () => {
      let pathway = createPathway('spm');
      const stpm = addChild(pathway, pathway.rootId, 'stpm');
      const stpmInfo = computeMeritTierForNode(stpm.pathway, index, stpm.childId, { spm: sixAPlus }, {});
      expect(stpmInfo).toBeNull();

      let matrikPathway = createPathway('spm');
      const matrik = addChild(matrikPathway, matrikPathway.rootId, 'matrikulasi');
      const matrikInfo = computeMeritTierForNode(matrik.pathway, index, matrik.childId, { spm: sixAPlus }, {});
      expect(matrikInfo).toBeNull();

      let uecPathway = createPathway('spm');
      const uec = addChild(uecPathway, uecPathway.rootId, 'uec');
      const uecInfo = computeMeritTierForNode(uec.pathway, index, uec.childId, { spm: sixAPlus }, {});
      expect(uecInfo).toBeNull();
    },
  );

  it('A-Level (a real private-college route) still shows a merit tier on its own card, unaffected by the STPM/UEC/Matrikulasi carve-out', () => {
    let pathway = createPathway('spm');
    const aLevel = addChild(pathway, pathway.rootId, 'a_level');

    const info = computeMeritTierForNode(aLevel.pathway, index, aLevel.childId, { spm: sixAPlus }, {});
    expect(info).not.toBeNull();
    expect(info!.qualificationLabel).toBe('SPM');
    expect(info!.tier).toBe('T3');
  });
});

describe("computeMeritTierForNode — Master's entering from a Degree (invented ladder, per explicit user request)", () => {
  it("computes a Master's tier from the parent Degree's CGPA", () => {
    const pathway = createPathway('degree-psychology');
    const master = addChild(pathway, pathway.rootId, 'master-psychology');

    const info = computeMeritTierForNode(
      master.pathway,
      index,
      master.childId,
      {},
      { 'degree-psychology': { kind: 'cgpa', value: 3.8 } },
    );
    expect(info).not.toBeNull();
    expect(info!.qualificationLabel).toBe('Degree');
    expect(info!.tier).toBe('T1');
  });

  it('returns below-tier for a CGPA under every threshold, and a resultsPending placeholder before any CGPA is entered', () => {
    const pathway = createPathway('degree-psychology');
    const master = addChild(pathway, pathway.rootId, 'master-psychology');

    const belowInfo = computeMeritTierForNode(
      master.pathway,
      index,
      master.childId,
      {},
      { 'degree-psychology': { kind: 'cgpa', value: 2.5 } },
    );
    expect(belowInfo).not.toBeNull();
    expect(belowInfo!.tier).toBe('below');

    const noResultInfo = computeMeritTierForNode(master.pathway, index, master.childId, {}, {});
    expect(noResultInfo).not.toBeNull();
    expect(noResultInfo!.resultsPending).toBe(true);
    expect(noResultInfo!.qualificationLabel).toBe('Degree');
    expect(noResultInfo!.waiverPercent).toBeNull();
  });
});

describe('computeMeritTierForNode — resultsPending placeholder when the preceding stage has no results yet (per explicit user request: never hide the section entirely, prompt instead)', () => {
  it('foundation-{field} from SPM: real tier once SPM results exist, resultsPending placeholder before any are entered', () => {
    const pathway = createPathway('spm');
    const foundation = addChild(pathway, pathway.rootId, 'foundation-compsci');

    const pending = computeMeritTierForNode(foundation.pathway, index, foundation.childId, {}, {});
    expect(pending).not.toBeNull();
    expect(pending!.resultsPending).toBe(true);
    expect(pending!.qualificationLabel).toBe('SPM');
    expect(pending!.waiverPercent).toBeNull();
    expect(pending!.excluded).toBe(false);

    const real = computeMeritTierForNode(foundation.pathway, index, foundation.childId, { spm: sixAPlus }, {});
    expect(real).not.toBeNull();
    expect(real!.resultsPending).toBeUndefined();
    expect(real!.tier).toBe('T3');
  });

  it('degree-{field} from Foundation: resultsPending placeholder before a Foundation CGPA is entered', () => {
    let pathway = createPathway('spm');
    const foundation = addChild(pathway, pathway.rootId, 'foundation-compsci');
    pathway = foundation.pathway;
    const degree = addChild(pathway, foundation.childId, 'degree-compsci');

    const pending = computeMeritTierForNode(degree.pathway, index, degree.childId, {}, {});
    expect(pending).not.toBeNull();
    expect(pending!.resultsPending).toBe(true);
    expect(pending!.qualificationLabel).toBe('Foundation');

    const real = computeMeritTierForNode(
      degree.pathway,
      index,
      degree.childId,
      {},
      { 'foundation-compsci': { kind: 'cgpa', value: 3.95 } },
    );
    expect(real).not.toBeNull();
    expect(real!.resultsPending).toBeUndefined();
    expect(real!.tier).toBe('T1');
  });

  it('degree-{field} from Diploma (credit-transfer branch): resultsPending placeholder before a Diploma CGPA is entered', () => {
    let pathway = createPathway('spm');
    const diploma = addChild(pathway, pathway.rootId, 'diploma-compsci');
    pathway = diploma.pathway;
    const degree = addChild(pathway, diploma.childId, 'degree-compsci');

    const pending = computeMeritTierForNode(degree.pathway, index, degree.childId, {}, {});
    expect(pending).not.toBeNull();
    expect(pending!.resultsPending).toBe(true);
    expect(pending!.qualificationLabel).toBe('Diploma');
    expect(pending!.diplomaProgressionNote).toBeUndefined();

    const real = computeMeritTierForNode(
      degree.pathway,
      index,
      degree.childId,
      {},
      { 'diploma-compsci': { kind: 'cgpa', value: 3.5 } },
    );
    expect(real).not.toBeNull();
    expect(real!.resultsPending).toBeUndefined();
    expect(real!.diplomaProgressionNote).not.toBeNull();
  });

  it("a generic Pre-U route's own card (e.g. A-Level from SPM): resultsPending placeholder before SPM results are entered", () => {
    const pathway = createPathway('spm');
    const aLevel = addChild(pathway, pathway.rootId, 'a_level');

    const pending = computeMeritTierForNode(aLevel.pathway, index, aLevel.childId, {}, {});
    expect(pending).not.toBeNull();
    expect(pending!.resultsPending).toBe(true);
    expect(pending!.qualificationLabel).toBe('SPM');
  });

  it('resultsPendingAncestorTreeNodeId points at the SPM card so the "Enter your X results" prompt can jump straight there', () => {
    const pathway = createPathway('spm');
    const foundation = addChild(pathway, pathway.rootId, 'foundation-compsci');

    const pending = computeMeritTierForNode(foundation.pathway, index, foundation.childId, {}, {});
    expect(pending!.resultsPendingAncestorTreeNodeId).toBe(pathway.rootId);
  });
});

describe('computeMeritTierForNode — Foundation in Arts/Science track (not field-scoped, so it needs a field alias to unlock a merit tier at all: per explicit user direction, Arts follows Business, Science follows Health Sciences)', () => {
  it('foundation-arts-track: resultsPending placeholder before any SPM result, real tier once entered', () => {
    const pathway = createPathway('spm');
    const foundation = addChild(pathway, pathway.rootId, 'foundation-arts-track');

    const pending = computeMeritTierForNode(foundation.pathway, index, foundation.childId, {}, {});
    expect(pending).not.toBeNull();
    expect(pending!.resultsPending).toBe(true);
    expect(pending!.qualificationLabel).toBe('SPM');
    expect(pending!.resultsPendingAncestorTreeNodeId).toBe(pathway.rootId);

    const real = computeMeritTierForNode(foundation.pathway, index, foundation.childId, { spm: sixAPlus }, {});
    expect(real).not.toBeNull();
    expect(real!.resultsPending).toBeUndefined();
    expect(real!.tier).toBe('T3');
  });

  it('foundation-science-track: also gets a real merit tier (Health Sciences alias), not excluded like the real medicine/dentistry fields would be', () => {
    const pathway = createPathway('spm');
    const foundation = addChild(pathway, pathway.rootId, 'foundation-science-track');

    const info = computeMeritTierForNode(foundation.pathway, index, foundation.childId, { spm: sixAPlus }, {});
    expect(info).not.toBeNull();
    expect(info!.tier).toBe('T3');
    expect(info!.excluded).toBe(false);
  });
});

describe('computeMeritTierForNode — Foundation-level Medicine/Dentistry bypass the usual exclusion (per explicit user request: ALL Foundation tracks, no exceptions)', () => {
  it('Foundation Medicine shows a real, non-excluded waiver before an institution is picked', () => {
    const pathway = createPathway('spm');
    const foundation = addChild(pathway, pathway.rootId, 'foundation-medicine');

    const info = computeMeritTierForNode(foundation!.pathway, index, foundation!.childId, { spm: sixAPlus }, {});
    expect(info).not.toBeNull();
    expect(info!.excluded).toBe(false);
    expect(info!.reason).toBeUndefined();
    expect(info!.waiverPercent).not.toBeNull();
  });

  it('Foundation Dentistry shows a real, non-excluded waiver once an institution is picked', () => {
    let pathway = createPathway('spm');
    const foundation = addChild(pathway, pathway.rootId, 'foundation-dentistry');
    pathway = pathwayReducer(foundation!.pathway, {
      type: 'SET_INSTITUTION',
      pathwayTreeNodeId: foundation!.childId,
      institutionId: 'inst-sunway',
    });

    const info = computeMeritTierForNode(pathway, index, foundation!.childId, { spm: sixAPlus }, {});
    expect(info).not.toBeNull();
    expect(info!.excluded).toBe(false);
    expect(info!.waiverPercent).not.toBeNull();
  });

  it('Degree-level Medicine/Dentistry still stays excluded — the bypass is Foundation-only, not asked to extend further', () => {
    let pathway = createPathway('spm');
    const stpm = addChild(pathway, pathway.rootId, 'stpm');
    pathway = stpm.pathway;
    const degree = addChild(pathway, stpm.childId, 'degree-medicine');

    const info = computeMeritTierForNode(degree!.pathway, index, degree!.childId, {}, { stpm: { kind: 'cgpa', value: 3.95 } });
    expect(info).not.toBeNull();
    expect(info!.excluded).toBe(true);
    expect(info!.reason).toContain('Medicine/Dentistry');
  });
});

describe('levelFeedsAMeritScholarship', () => {
  it('now includes STPM/Matrikulasi/UEC (reversed from the prior exclusion)', () => {
    expect(levelFeedsAMeritScholarship('stpm')).toBe(true);
    expect(levelFeedsAMeritScholarship('matrikulasi')).toBe(true);
    expect(levelFeedsAMeritScholarship('uec')).toBe(true);
  });

  it("includes a MY Degree node — its CGPA feeds a Master's tier", () => {
    expect(levelFeedsAMeritScholarship('degree-psychology')).toBe(true);
  });

  it('excludes UK/AU Degree nodes — they never feed a merit tier', () => {
    expect(levelFeedsAMeritScholarship('uk-degree-psychology')).toBe(false);
    expect(levelFeedsAMeritScholarship('au-degree-psychology')).toBe(false);
  });
});

describe('computeMeritTierForNode — a Degree scholarship rests on a typed-in CGPA, never one guessed from subject grades', () => {
  function foundationToDegree() {
    let pathway = createPathway('spm');
    const foundation = addChild(pathway, pathway.rootId, 'foundation-accounting');
    pathway = foundation.pathway;
    const degree = addChild(pathway, foundation.childId, 'degree-accounting');
    return { pathway: degree.pathway, foundationNodeId: 'foundation-accounting', degreeId: degree.childId };
  }
  const subjects = [
    { subject: 'Mathematics', grade: 'A+' },
    { subject: 'English', grade: 'A+' },
    { subject: 'Sejarah', grade: 'A+' },
  ];

  it('stays pending when only Foundation subjects are entered, however good the grades', () => {
    const { pathway, foundationNodeId, degreeId } = foundationToDegree();
    const info = computeMeritTierForNode(pathway, index, degreeId, { [foundationNodeId]: subjects }, {});
    expect(info?.resultsPending).toBe(true);
    expect(info?.tier).toBeNull();
  });

  it('gives a tier once the Foundation CGPA is typed in', () => {
    const { pathway, foundationNodeId, degreeId } = foundationToDegree();
    const info = computeMeritTierForNode(pathway, index, degreeId, { [foundationNodeId]: subjects }, { [foundationNodeId]: { kind: 'cgpa', value: 3.9 } });
    expect(info?.resultsPending).toBeFalsy();
    expect(info?.tier).toBe('T1');
  });
});

describe('computeMeritTierForNode — saved results count only once the card has been confirmed with Done', () => {
  const spmGrades = Array.from({ length: 9 }, (_, i) => ({ subject: `Subject${i}`, grade: 'A+' }));

  it('stays pending on a new card even though SPM results were saved earlier', () => {
    let pathway = createPathway('spm');
    pathway = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: pathway.rootId, graphNodeId: 'foundation-psychology', edgeId: 'e-spm-foundation-psychology', childId: 'f' });
    const info = computeMeritTierForNode(pathway, index, 'f', { spm: spmGrades }, {});
    expect(info?.resultsPending).toBe(true);
    expect(info?.tier).toBeNull();
  });

  it('applies the saved results as soon as the card is confirmed', () => {
    let pathway = createPathway('spm');
    pathway = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: pathway.rootId, graphNodeId: 'foundation-psychology', edgeId: 'e-spm-foundation-psychology', childId: 'f' });
    pathway = pathwayReducer(pathway, { type: 'CONFIRM_RESULTS', pathwayTreeNodeId: 'f' });
    const info = computeMeritTierForNode(pathway, index, 'f', { spm: spmGrades }, {});
    expect(info?.resultsPending).toBeFalsy();
    expect(info?.tier).toBe('T1');
  });
});
