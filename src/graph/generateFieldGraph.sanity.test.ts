import { describe, expect, it } from 'vitest';
import { generateFieldGraph } from './generateFieldGraph';

describe('generateFieldGraph sanity', () => {
  const graph = generateFieldGraph();

  it('produces 29 institution nodes (incl. the UNITEN placeholder)', () => {
    expect(graph.nodes.filter((n) => n.type === 'institution')).toHaveLength(29);
  });

  it('produces a degree node for every one of the 32 fields', () => {
    const degreeFields = new Set(
      graph.nodes.filter((n) => n.id.startsWith('degree-')).map((n) => n.field),
    );
    expect(degreeFields.size).toBe(32);
  });

  it('vetmed is offered at exactly 2 institutions (UPM + IMU)', () => {
    const offeringInstIds = graph.edges
      .filter((e) => e.from === 'degree-vetmed' && e.to.startsWith('inst-'))
      .map((e) => e.to)
      .sort();
    expect(offeringInstIds).toEqual(['inst-imu', 'inst-upm'].sort());
  });

  it('vetmed (regulated, no hand-authored chain) gets a professional_requirement node', () => {
    expect(graph.nodes.some((n) => n.id === 'reg-vetmed')).toBe(true);
    expect(graph.nodes.some((n) => n.id === 'career-vetmed')).toBe(true);
  });

  it('generates the generic Foundation Arts/Science tracks, sourced from preu_programmes.json\'s generic "foundation" provider entries', () => {
    const artsNode = graph.nodes.find((n) => n.id === 'foundation-arts-track');
    const scienceNode = graph.nodes.find((n) => n.id === 'foundation-science-track');
    expect(artsNode).toBeDefined();
    expect(scienceNode).toBeDefined();
    expect(artsNode?.institutionCount).toBeGreaterThan(0);
    // Sunway's real "RM17k–30k · 1 yr (FIA/FIST)" entry should be picked up as a real offering.
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'inst-sunway')).toBe(true);
    // 'arts' is itself a real field id ('Arts, Design & Media') — confirms no id collision with
    // that field's own foundation-arts node.
    expect(graph.nodes.some((n) => n.id === 'foundation-arts')).toBe(true);
  });

  it('Foundation (Science track) connects to every degree, including Science/Engineering/Healthcare fields', () => {
    expect(graph.edges.some((e) => e.from === 'foundation-science-track' && e.to === 'degree-medicine')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'foundation-science-track' && e.to === 'degree-mech_eng')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'foundation-science-track' && e.to === 'degree-biomed')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'foundation-science-track' && e.to === 'degree-business')).toBe(true);
  });

  it('Foundation (Arts track) does NOT connect to Science/Engineering/Healthcare degrees, but does connect to non-STEM ones', () => {
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'degree-medicine')).toBe(false);
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'degree-mech_eng')).toBe(false);
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'degree-biomed')).toBe(false);
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'degree-pharmacy')).toBe(false);
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'degree-business')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'degree-law')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'degree-arts')).toBe(true);
  });

  it('Foundation (Arts track) DOES connect to Psychology, Computer Science, Cyber Security, and Data Science', () => {
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'degree-psychology')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'degree-compsci')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'degree-cyber')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'foundation-arts-track' && e.to === 'degree-datasci')).toBe(true);
  });

  it('Sunway Medicine degree edge carries the real fee (RM496,500)', () => {
    const edge = graph.edges.find((e) => e.from === 'degree-medicine' && e.to === 'inst-sunway');
    expect(edge?.offeringCostMYR).toBe(496500);
  });

  it('Sunway Nursing has both a diploma and degree node', () => {
    expect(graph.nodes.some((n) => n.id === 'diploma-nursing')).toBe(true);
    expect(graph.nodes.some((n) => n.id === 'degree-nursing')).toBe(true);
    const diplomaEdge = graph.edges.find((e) => e.from === 'diploma-nursing' && e.to === 'inst-sunway');
    expect(diplomaEdge?.offeringCostMYR).toBe(56000);
  });

  it('has no medicine diploma node (fees.json shows na for every institution)', () => {
    expect(graph.nodes.some((n) => n.id === 'diploma-medicine')).toBe(false);
  });

  it('diploma→degree edges carry 12 months of advanced standing', () => {
    const edge = graph.edges.find((e) => e.id === 'e-diploma-business-degree-business');
    expect(edge?.advancedStandingMonths).toBe(12);
  });

  it('regulated fields without a hand-authored chain get a professional_requirement node', () => {
    expect(graph.nodes.some((n) => n.id === 'reg-nursing')).toBe(true);
    expect(graph.nodes.some((n) => n.id === 'career-nursing')).toBe(true);
  });

  it('does not duplicate the hand-authored psychology/medicine/law/engineering/architecture/accounting career chains', () => {
    for (const field of ['psychology', 'medicine', 'law', 'engineering', 'architecture', 'accounting']) {
      expect(graph.nodes.some((n) => n.id === `career-${field}`)).toBe(false);
    }
  });

  it('produces a reasonable total node/edge count', () => {
    expect(graph.nodes.length).toBeGreaterThan(50);
    expect(graph.edges.length).toBeGreaterThan(100);
  });

  it('A-Level is wired to its real per-institution providers, not just an indicative range', () => {
    const aLevel = graph.nodes.find((n) => n.id === 'a_level');
    expect(aLevel?.institutionCount).toBe(7);
    const sunwayEdge = graph.edges.find((e) => e.from === 'a_level' && e.to === 'inst-sunway');
    expect(sunwayEdge?.offeringCostMYR).toBe(46000); // midpoint of RM40k-52k
    expect(sunwayEdge?.offeringDurationMonths).toBe(18); // min of 1.5-2yr
  });

  it('MCKL A-Level is wired in with a single fixed fee/duration, not a range', () => {
    const mcklEdge = graph.edges.find((e) => e.from === 'a_level' && e.to === 'inst-mckl');
    expect(mcklEdge?.offeringCostMYR).toBe(20000);
    expect(mcklEdge?.offeringDurationMonths).toBe(18);
  });

  it('IBDP providers with no fee figure still appear, with a descriptive note instead of a fabricated cost', () => {
    const taylorsEdge = graph.edges.find((e) => e.from === 'ibdp' && e.to === 'inst-taylors');
    expect(taylorsEdge?.offeringCostMYR).toBeUndefined();
    expect(taylorsEdge?.offeringDurationMonths).toBeUndefined();
    expect(taylorsEdge?.offeringCourseName).toBe("Taylor's Int'l School");

    const intiEdge = graph.edges.find((e) => e.from === 'ibdp' && e.to === 'inst-inti');
    expect(intiEdge?.offeringCostMYR).toBeUndefined();
    expect(intiEdge?.offeringDurationMonths).toBe(24);
  });

  it('STPM (government-run, no providers entry) is unaffected — no institution edges', () => {
    const stpm = graph.nodes.find((n) => n.id === 'stpm');
    expect(stpm?.institutionCount).toBeUndefined();
    expect(graph.edges.some((e) => e.from === 'stpm' && e.to.startsWith('inst-'))).toBe(false);
  });
});
