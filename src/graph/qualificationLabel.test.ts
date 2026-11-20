import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { enterResultsLabel, shortQualificationName } from './qualificationLabel';

const label = (id: string) => enterResultsLabel(id, graph.nodes[id]);

describe('enterResultsLabel', () => {
  it('names secondary and pre-university qualifications', () => {
    expect(label('spm')).toBe('1. Enter SPM Results');
    expect(label('igcse')).toBe('1. Enter IGCSE Results');
    expect(label('stpm')).toBe('1. Enter STPM Results');
    expect(label('a_level')).toBe('1. Enter A-Level Results');
    expect(label('ibdp')).toBe('1. Enter IB Results');
    expect(label('ibmyp')).toBe('1. Enter IB MYP Results');
    expect(label('ausmat')).toBe('1. Enter AUSMAT Results');
    expect(label('cimp')).toBe('1. Enter CIMP Results');
    expect(label('matrikulasi')).toBe('1. Enter Matrikulasi Results');
    expect(label('uec')).toBe('1. Enter UEC Results');
  });

  it('uses just the level for programmes, in Malaysia, the UK and Australia', () => {
    expect(label('foundation-compsci')).toBe('1. Enter Foundation Results');
    expect(label('foundation-arts-track')).toBe('1. Enter Foundation Results');
    expect(label('diploma-business')).toBe('1. Enter Diploma Results');
    expect(label('degree-medicine')).toBe('1. Enter Degree Results');
    expect(label('uk-degree-compsci')).toBe('1. Enter Degree Results');
    expect(label('au-master-business')).toBe('1. Enter Masters Results');
    expect(label('phd-health')).toBe('1. Enter PhD Results');
  });

  it('never returns an empty name for any node in the graph', () => {
    for (const node of Object.values(graph.nodes)) {
      if (node.type === 'institution' || node.type === 'career') continue;
      expect(shortQualificationName(node.id, node).length, node.id).toBeGreaterThan(0);
    }
  });
});
