import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { graph } from '../../data/seed';
import { buildIndex } from '../../graph/traversal';
import { createPathway, pathwayReducer } from '../../graph/store';
import type { MeritTierInfo } from '../../graph/meritTier';
import { MeritScholarshipQualified } from './MeritScholarshipQualified';

const index = buildIndex(graph);

function foundationNode() {
  let p = createPathway('igcse');
  p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: 'foundation-compsci', edgeId: null, childId: 'f' });
  p = pathwayReducer(p, { type: 'SET_INSTITUTION', pathwayTreeNodeId: 'f', institutionId: 'inst-apu' });
  return p.nodes.f;
}

const render = (meritTier: MeritTierInfo | null, meritDeduction: { min: number; max: number } | null, grossFeeRange: { min: number; max: number } | null = { min: 25000, max: 25000 }) =>
  renderToStaticMarkup(
    <MeritScholarshipQualified
      meritTier={meritTier}
      graphNode={graph.nodes['foundation-compsci']}
      treeNode={foundationNode()}
      index={index}
      meritDeduction={meritDeduction}
      qualificationName="IGCSE"
      grossFeeRange={grossFeeRange}
    />,
  );

const base: MeritTierInfo = { tier: 'T3', waiver: '25%', waiverPercent: { min: 25, max: 25 }, excluded: false, qualificationLabel: 'IGCSE' };

describe('MeritScholarshipQualified', () => {
  it('shows "You Saved RMxx" in green when a tier is matched', () => {
    const html = render(base, { min: 7000, max: 7000 });
    expect(html).toContain('You Saved');
    expect(html).toContain('merit-qualified__saved-amount');
    expect(html).toContain('RM7k');
    expect(html).toContain('Tier 3 · 25% tuition waiver');
    expect(html).not.toContain('Fill up');
  });

  it('falls back to the waiver percentage when no fee is known', () => {
    expect(render(base, null)).toContain('25%');
  });

  it('shows the italic fill-up note while the results cannot be matched yet', () => {
    const pending = render({ ...base, tier: null, waiver: '—', waiverPercent: null, resultsPending: true }, null);
    expect(pending).toContain('Fill up IGCSE results to see if you qualify for any merit scholarship');
    expect(pending).toContain('merit-qualified__fill-note');
    expect(pending).toContain('Potential Savings');
    expect(pending).toContain('merit-qualified__potential-amount');
    expect(pending).not.toContain('You Saved');
    const below = render({ ...base, tier: 'below', waiver: '—', waiverPercent: null }, null);
    expect(below).toContain('Fill up IGCSE results to see if you qualify for any merit scholarship');
  });

  it('names the university in the scheme dropdown', () => {
    expect(render(base, null)).toMatch(/See .+(?:'|&#x27;)s Merit Scholarship Scheme/);
  });
});
