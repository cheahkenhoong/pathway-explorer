import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex, validNextSteps } from './traversal';
import { SCIENCE_ENGINEERING_HEALTH_FIELD_IDS } from './generateFieldGraph';

const index = buildIndex(graph);
const degreeCountries = (nodeId: string) =>
  new Set(validNextSteps(index, nodeId).filter((s) => /degree/.test(s.node.id) && s.node.type !== 'institution').map((s) => s.node.countryDestination));

describe('Add next step after a Foundation or Diploma', () => {
  it('offers a UK and an Australian degree as well as a Malaysian one after the broad Foundation tracks', () => {
    for (const track of ['foundation-science-track', 'foundation-arts-track']) {
      expect([...degreeCountries(track)].sort(), track).toEqual(['AU', 'MY', 'UK']);
    }
  });

  it('keeps the Arts track away from science, engineering and health degrees abroad, as at home', () => {
    const abroadFrom = (track: string) =>
      validNextSteps(index, track)
        .filter((s) => s.node.countryDestination !== 'MY' && /degree/.test(s.node.id) && s.node.type !== 'institution')
        .map((s) => s.node.field);
    const arts = abroadFrom('foundation-arts-track');
    for (const field of SCIENCE_ENGINEERING_HEALTH_FIELD_IDS) expect(arts, field).not.toContain(field);
    expect(arts).toContain('business');
    const science = abroadFrom('foundation-science-track');
    expect(science).toContain('medicine');
  });

  it('already offers all three countries after every field-specific Foundation and Diploma', () => {
    const ids = Object.keys(index.graph.nodes).filter((id) => /^(foundation|diploma)-/.test(id) && !id.endsWith('-track'));
    expect(ids.length).toBeGreaterThan(20);
    for (const id of ids) expect([...degreeCountries(id)].sort(), id).toEqual(['AU', 'MY', 'UK']);
  });
});
