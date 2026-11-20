import { describe, expect, it } from 'vitest';
import { allAuEligibilityRules, allEligibilityRules, allUkEligibilityRules } from './allRules';
import { explainNodeEligibility } from './engine';
import { MAX_SUBJECT_REQUIREMENTS, isSubjectCheckRule } from '../engines/subjectLimit';
import type { EligibilityContext } from '../types/eligibility';

const isSubjectLine = isSubjectCheckRule;

const PARENTS: { parentNodeId: string; nearestSecondaryAncestorId?: string }[] = [
  { parentNodeId: 'spm' },
  { parentNodeId: 'igcse' },
  { parentNodeId: 'ibmyp' },
  { parentNodeId: 'a_level', nearestSecondaryAncestorId: 'spm' },
  { parentNodeId: 'stpm', nearestSecondaryAncestorId: 'spm' },
  { parentNodeId: 'ibdp', nearestSecondaryAncestorId: 'igcse' },
  { parentNodeId: 'foundation-compsci', nearestSecondaryAncestorId: 'spm' },
  { parentNodeId: 'diploma-compsci', nearestSecondaryAncestorId: 'spm' },
];

describe('no checklist asks for more than three subjects', () => {
  const rules = [...allEligibilityRules, ...allUkEligibilityRules, ...allAuEligibilityRules];
  const nodeIds = [...new Set(rules.map((r) => r.nodeId))];

  it('holds for every node, from every starting qualification', () => {
    const worst: string[] = [];
    for (const nodeId of nodeIds) {
      for (const parent of PARENTS) {
        const ctx: EligibilityContext = { resultsByLevel: {}, parentLevelResults: [], ...parent };
        const checks = explainNodeEligibility(nodeId, ctx, rules);
        const bySection = new Map<string, number>();
        for (const c of checks) {
          if (isSubjectLine(c.rule)) bySection.set(c.section ?? '_', (bySection.get(c.section ?? '_') ?? 0) + 1);
        }
        for (const [section, count] of bySection) if (count > MAX_SUBJECT_REQUIREMENTS) worst.push(`${nodeId} <- ${parent.parentNodeId} [${section}]: ${count}`);
      }
    }
    expect(worst).toEqual([]);
  });
});
