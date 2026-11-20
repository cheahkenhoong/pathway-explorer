import { describe, expect, it } from 'vitest';
import type { Pathway, PathwayTreeNode } from '../types/pathway';
import { findNearestSecondaryAncestor, resolveSecondaryResults } from './secondaryPrerequisite';

function node(id: string, graphNodeId: string, parentId: string | null): PathwayTreeNode {
  return {
    id,
    graphNodeId,
    parentId,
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
  };
}

function pathway(nodes: PathwayTreeNode[], rootId: string): Pathway {
  return {
    id: 'p',
    name: 'test',
    rootId,
    nodes: Object.fromEntries(nodes.map((n) => [n.id, n])),
    countryOrigin: 'MY',
    countryDestination: 'MY',
    createdAt: '',
    lastModified: '',
  };
}

describe('secondaryPrerequisite', () => {
  describe('findNearestSecondaryAncestor', () => {
    it('finds SPM as the ancestor of a normally-built spm -> foundation -> degree chain', () => {
      const nodes = [
        node('n1', 'spm', null),
        node('n2', 'foundation-medicine', 'n1'),
        node('n3', 'degree-medicine', 'n2'),
      ];
      const p = pathway(nodes, 'n1');
      expect(findNearestSecondaryAncestor(p, 'n3')).toBe('spm');
    });

    it('finds IGCSE just as readily as SPM', () => {
      const nodes = [
        node('n1', 'igcse', null),
        node('n2', 'foundation-medicine', 'n1'),
        node('n3', 'degree-medicine', 'n2'),
      ];
      const p = pathway(nodes, 'n1');
      expect(findNearestSecondaryAncestor(p, 'n3')).toBe('igcse');
    });

    it('returns null when the pathway is rooted past secondary school (no ancestor exists)', () => {
      const nodes = [node('n1', 'foundation-medicine', null), node('n2', 'degree-medicine', 'n1')];
      const p = pathway(nodes, 'n1');
      expect(findNearestSecondaryAncestor(p, 'n2')).toBeNull();
    });
  });

  describe('resolveSecondaryResults', () => {
    const spmResults = [{ subject: 'Biology', grade: 'A' }];
    const igcseResults = [{ subject: 'Biology', grade: 'B' }];

    it('uses the ancestor-specific results when an ancestor id is given', () => {
      expect(resolveSecondaryResults({ spm: spmResults, igcse: igcseResults }, 'igcse')).toBe(igcseResults);
    });

    it('scans all four canonical keys for the first non-empty one when there is no ancestor', () => {
      expect(resolveSecondaryResults({ igcse: igcseResults }, null)).toBe(igcseResults);
    });

    it('returns an empty array when nothing has been entered anywhere', () => {
      expect(resolveSecondaryResults({}, null)).toEqual([]);
    });
  });
});
