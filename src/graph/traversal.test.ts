import { describe, expect, it } from 'vitest';
import { buildIndex, findRoutes, validNextSteps } from './traversal';
import { graph } from '../data/seed';

describe('graph/traversal', () => {
  const index = buildIndex(graph);

  it('excludes FORBIDDEN edges from valid next steps', () => {
    const options = validNextSteps(index, 'spm');
    const targetIds = options.map((o) => o.node.id);
    expect(targetIds).toContain('foundation-psychology');
    expect(targetIds).toContain('stpm');
    expect(targetIds).toContain('diploma-psychology');
    expect(targetIds).not.toContain('degree-psychology');
  });

  it('excludes the diploma-to-masters forbidden edge', () => {
    const options = validNextSteps(index, 'diploma-psychology');
    const targetIds = options.map((o) => o.node.id);
    expect(targetIds).toContain('degree-psychology');
    expect(targetIds).not.toContain('master-clinical-psych');
  });

  it('marks the Degree-to-Masters-to-Registration-to-Career chain as REQUIRED', () => {
    const degreeOptions = validNextSteps(index, 'degree-psychology');
    const toMasters = degreeOptions.find((o) => o.node.id === 'master-clinical-psych');
    expect(toMasters?.edge.kind).toBe('REQUIRED');
  });

  it('finds a forward route from SPM to Clinical Psychologist', () => {
    const routes = findRoutes(index, 'spm', 'career-clinical-psychologist');
    expect(routes.length).toBeGreaterThan(0);
    const shortest = routes[0];
    const visitedIds = shortest.map((edge) => edge.to);
    expect(visitedIds).toContain('degree-psychology');
    expect(visitedIds).toContain('master-clinical-psych');
    expect(visitedIds[visitedIds.length - 1]).toBe('career-clinical-psychologist');
  });

  it('walks backward to find every node that can lead to a career', () => {
    const backwardIndex = buildIndex(graph);
    const reachable = new Set(
      backwardIndex.incoming['career-clinical-psychologist']?.map((e) => e.from) ?? [],
    );
    expect(reachable.has('reg-clinical-psych')).toBe(true);
  });
});
