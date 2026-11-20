import { describe, expect, it } from 'vitest';
import type { GraphNode } from '../types/graph';
import type { PathwayTreeNode } from '../types/pathway';
import { createPathway, pathwayReducer } from './store';
import { buildIndex, validNextSteps } from './traversal';
import { graph } from '../data/seed';
import {
  buildSavedPathwaySnapshot,
  chainSaveGateSatisfied,
  stageSpecialArrangement,
  stageTypeLabel,
} from './buildSavedPathwaySnapshot';
import { buildCourseId, coursesFor } from './courses';

const index = buildIndex(graph);

function node(id: string, overrides: Partial<PathwayTreeNode> = {}): PathwayTreeNode {
  return {
    id,
    graphNodeId: id,
    parentId: null,
    edgeId: null,
    childrenIds: [],
    collapsed: false,
    minimized: false,
    source: 'manual',
    selectedInstitutionId: null,
    customInstitutionName: null,
    selectedCourseId: null,
    transfer: null,
    meritScholarshipIncluded: true,
    ptptnLoanIncluded: true,
    otherScholarshipsIncluded: true,
    feeWaiversIncluded: true,
    specialScholarshipSelections: {},
    note: '',
    verified: false,
    appliedForApplication: false,
    ...overrides,
  };
}

function graphNode(overrides: Partial<GraphNode>): GraphNode {
  return {
    id: 'x',
    type: 'programme',
    name: 'X',
    countryOrigin: 'MY',
    countryDestination: 'MY',
    ...overrides,
  };
}

const actionsFor = (pathway: ReturnType<typeof createPathway>) => ({
  institutionsFor: (pathwayTreeNodeId: string) => {
    const treeNode = pathway.nodes[pathwayTreeNodeId];
    if (!treeNode) return [];
    return validNextSteps(index, treeNode.graphNodeId).filter((s) => s.node.type === 'institution');
  },
});

describe('stageTypeLabel', () => {
  it('labels MY field-scoped ids by their prefix', () => {
    expect(stageTypeLabel(graphNode({ id: 'foundation-psychology' }))).toBe('Foundation');
    expect(stageTypeLabel(graphNode({ id: 'diploma-business', type: 'qualification' }))).toBe('Diploma');
    expect(stageTypeLabel(graphNode({ id: 'degree-psychology' }))).toBe("Bachelor's");
    expect(stageTypeLabel(graphNode({ id: 'master-psychology' }))).toBe("Master's");
    expect(stageTypeLabel(graphNode({ id: 'phd-psychology' }))).toBe('PhD');
  });

  it('strips the country prefix for UK/AU ids before matching', () => {
    expect(stageTypeLabel(graphNode({ id: 'uk-degree-topup-business', countryDestination: 'UK' }))).toBe("Bachelor's");
    expect(stageTypeLabel(graphNode({ id: 'au-foundation-psychology', countryDestination: 'AU' }))).toBe('Foundation');
  });

  it('gives the Navitas entry node its own label, not the generic Foundation one', () => {
    expect(stageTypeLabel(graphNode({ id: 'uk-foundation-navitas', countryDestination: 'UK' }))).toBe(
      'Navitas Pathway Programme',
    );
  });

  it('recognizes a generic Pre-U route id regardless of prefix shape', () => {
    expect(stageTypeLabel(graphNode({ id: 'stpm', type: 'qualification' }))).toBe('Pre-University');
  });

  it('falls back to a generic node-type label for an unmatched id (e.g. a starting-point qualification)', () => {
    expect(stageTypeLabel(graphNode({ id: 'spm', type: 'qualification' }))).toBe('Qualification');
  });
});

describe('stageSpecialArrangement', () => {
  it('detects an official transfer from the tree node, not the graph node id', () => {
    const transferNode = node('t1', { transfer: { origin: 'official', targetInstitutionId: 'inst-x', targetCountry: 'UK', yearsAbroad: 2 } });
    expect(stageSpecialArrangement(transferNode, graphNode({ id: 'synth-node-t1' }))).toBe('transfer-official');
  });

  it('detects a custom transfer', () => {
    const transferNode = node('t2', { transfer: { origin: 'custom', targetInstitutionId: 'inst-x', targetCountry: 'AU', yearsAbroad: 1 } });
    expect(stageSpecialArrangement(transferNode, graphNode({ id: 'synth-node-t2' }))).toBe('transfer-custom');
  });

  it('detects a UK Top-Up Programme by id prefix', () => {
    expect(stageSpecialArrangement(node('n1'), graphNode({ id: 'uk-degree-topup-business', countryDestination: 'UK' }))).toBe('topup');
  });

  it('detects Navitas at both the foundation and degree stage, for both countries', () => {
    expect(stageSpecialArrangement(node('n2'), graphNode({ id: 'uk-foundation-navitas', countryDestination: 'UK' }))).toBe('navitas');
    expect(stageSpecialArrangement(node('n3'), graphNode({ id: 'au-foundation-navitas', countryDestination: 'AU' }))).toBe('navitas');
    expect(stageSpecialArrangement(node('n4'), graphNode({ id: 'uk-degree-navitas-business', countryDestination: 'UK' }))).toBe('navitas');
    expect(stageSpecialArrangement(node('n5'), graphNode({ id: 'au-degree-navitas-business', countryDestination: 'AU' }))).toBe('navitas');
  });

  it('returns null for a plain node with no special arrangement', () => {
    expect(stageSpecialArrangement(node('n6'), graphNode({ id: 'degree-psychology' }))).toBeNull();
  });
});

describe('chainSaveGateSatisfied', () => {
  function pathwayToFoundation() {
    const pathway = createPathway('spm');
    return pathwayReducer(pathway, {
      type: 'ADD_CHILD',
      parentId: pathway.rootId,
      graphNodeId: 'foundation-psychology',
      edgeId: 'e-spm-foundation-psychology',
    });
  }

  it('passes when the only institution-bearing node has one selected', () => {
    let pathway = pathwayToFoundation();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });

    expect(chainSaveGateSatisfied(pathway, actionsFor(pathway), foundationId)).toBe(true);
  });

  it('fails when an institution-bearing node in the chain has none selected', () => {
    const pathway = pathwayToFoundation();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];

    expect(chainSaveGateSatisfied(pathway, actionsFor(pathway), foundationId)).toBe(false);
  });

  it('a custom institution name also satisfies the gate', () => {
    let pathway = pathwayToFoundation();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    pathway = pathwayReducer(pathway, { type: 'SET_CUSTOM_INSTITUTION', pathwayTreeNodeId: foundationId, name: 'Some College' });

    expect(chainSaveGateSatisfied(pathway, actionsFor(pathway), foundationId)).toBe(true);
  });

  it('the root SPM node never blocks the chain, since it offers no institution choices', () => {
    const pathway = createPathway('spm');
    expect(chainSaveGateSatisfied(pathway, actionsFor(pathway), pathway.rootId)).toBe(true);
  });

  it('fails when an EARLIER stage is missing an institution even if the leaf has one', () => {
    let pathway = pathwayToFoundation();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    // Foundation left unselected on purpose — only progress to Degree and select there.
    const degreeEdge = validNextSteps(index, 'foundation-psychology').find((o) => o.node.id === 'degree-psychology');
    pathway = pathwayReducer(pathway, {
      type: 'ADD_CHILD',
      parentId: foundationId,
      graphNodeId: 'degree-psychology',
      edgeId: degreeEdge!.edge.id,
    });
    const degreeId = pathway.nodes[foundationId].childrenIds[0];
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: degreeId, institutionId: 'inst-sunway' });

    expect(chainSaveGateSatisfied(pathway, actionsFor(pathway), degreeId)).toBe(false);
  });
});

describe('buildSavedPathwaySnapshot', () => {
  it('assembles a full snapshot from a real root-to-leaf chain', () => {
    let pathway = createPathway('spm');
    pathway = pathwayReducer(pathway, {
      type: 'ADD_CHILD',
      parentId: pathway.rootId,
      graphNodeId: 'foundation-psychology',
      edgeId: 'e-spm-foundation-psychology',
    });
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });

    const degreeEdge = validNextSteps(index, 'foundation-psychology').find((o) => o.node.id === 'degree-psychology');
    pathway = pathwayReducer(pathway, {
      type: 'ADD_CHILD',
      parentId: foundationId,
      graphNodeId: 'degree-psychology',
      edgeId: degreeEdge!.edge.id,
    });
    const degreeId = pathway.nodes[foundationId].childrenIds[0];
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: degreeId, institutionId: 'inst-sunway' });

    const snapshot = buildSavedPathwaySnapshot(pathway, index, degreeId, {}, {}, 'student', 'My Psychology Plan', 'ELIGIBLE');

    expect(snapshot.name).toBe('My Psychology Plan');
    expect(snapshot.workspace).toBe('student');
    expect(snapshot.startingPointName).toBe('SPM');
    expect(snapshot.stages).toHaveLength(3);
    expect(snapshot.finalStageName).toBe(index.graph.nodes['degree-psychology'].name);
    expect(snapshot.finalUniversityName).toBe(index.graph.nodes['inst-sunway'].name);
    expect(snapshot.finalProgrammeTypeLabel).toBe("Bachelor's");
    expect(snapshot.country).toBe('Malaysia');
    expect(snapshot.totalDurationMonths.minMonths).toBeGreaterThan(0);
    expect(snapshot.totalCostGrossMYR.minMYR).toBeGreaterThan(0);
    expect(snapshot.eligibility).toBe('ELIGIBLE');
    expect(snapshot.id).toMatch(/^saved-/);
  });

  function pathwayToBusinessDegree() {
    let pathway = createPathway('spm');
    const foundationEdge = validNextSteps(index, 'spm').find((o) => o.node.id === 'foundation-arts-track');
    pathway = pathwayReducer(pathway, {
      type: 'ADD_CHILD',
      parentId: pathway.rootId,
      graphNodeId: 'foundation-arts-track',
      edgeId: foundationEdge!.edge.id,
    });
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    const degreeEdge = validNextSteps(index, 'foundation-arts-track').find((o) => o.node.id === 'degree-business');
    pathway = pathwayReducer(pathway, {
      type: 'ADD_CHILD',
      parentId: foundationId,
      graphNodeId: 'degree-business',
      edgeId: degreeEdge!.edge.id,
    });
    const degreeId = pathway.nodes[foundationId].childrenIds[0];
    return { pathway, degreeId };
  }

  it('carries the picked course into the matching stage', () => {
    let { pathway, degreeId } = pathwayToBusinessDegree();
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: degreeId, institutionId: 'inst-sunway' });
    const courses = coursesFor({
      fieldId: 'business',
      fieldDisplayName: 'Business',
      level: 'degree',
      institutionGraphNodeId: 'inst-sunway',
      institutionName: index.graph.nodes['inst-sunway'].name,
      offeringCourseName: null,
    });
    const courseId = buildCourseId('degree-business', 'inst-sunway', courses[1].slot);
    pathway = pathwayReducer(pathway, { type: 'SET_COURSE', pathwayTreeNodeId: degreeId, courseId });

    const snapshot = buildSavedPathwaySnapshot(pathway, index, degreeId, {}, {}, 'student', 'My Business Plan', 'ELIGIBLE');

    const degreeStage = snapshot.stages.find((s) => s.graphNodeId === 'degree-business');
    expect(degreeStage?.courseName).toBe(courses[1].name);
  });

  it('leaves courseName null on a stage with no institution/course picked', () => {
    const { pathway, degreeId } = pathwayToBusinessDegree();

    const snapshot = buildSavedPathwaySnapshot(pathway, index, degreeId, {}, {}, 'student', 'My Business Plan', 'ELIGIBLE');

    const degreeStage = snapshot.stages.find((s) => s.graphNodeId === 'degree-business');
    expect(degreeStage?.courseName).toBeNull();
  });
});
