import { describe, expect, it } from 'vitest';
import { generateAuFieldGraph } from './generateAuFieldGraph';
import { auFees, auUniversities } from './auPathwayData';

describe('generateAuFieldGraph sanity', () => {
  const graph = generateAuFieldGraph();

  it('wires a MY degree -> AU Master\'s bridge edge for a Malaysia 32-field-expansion field', () => {
    const edge = graph.edges.find((e) => e.from === 'degree-vetmed' && e.to === 'au-master-vetmed');
    expect(edge).toBeDefined();
  });

  it('produces 42 au-inst institution nodes', () => {
    expect(graph.nodes.filter((n) => n.type === 'institution')).toHaveLength(42);
  });

  it('vetmed is offered at exactly the 7 real vet schools', () => {
    const offeringInstIds = graph.edges
      .filter((e) => e.from === 'au-degree-vetmed' && e.to.startsWith('au-inst-'))
      .map((e) => e.to)
      .sort();
    expect(offeringInstIds).toEqual(
      [
        'au-inst-university-of-melbourne',
        'au-inst-university-of-sydney',
        'au-inst-university-of-queensland-uq',
        'au-inst-adelaide-university',
        'au-inst-james-cook-university-jcu',
        'au-inst-murdoch-university',
        'au-inst-charles-sturt-university',
      ].sort(),
    );
  });

  it('does not offer the Foundation Year at specialist universities (Divinity/Avondale/Batchelor), field-specific or generic Arts/Science tracks', () => {
    const foundationInstIds = graph.edges.filter((e) => e.from.startsWith('au-foundation-')).map((e) => e.to);
    expect(foundationInstIds.length).toBeGreaterThan(0);
    expect(foundationInstIds).not.toContain('au-inst-university-of-divinity');
    expect(foundationInstIds).not.toContain('au-inst-avondale-university');
    expect(foundationInstIds).not.toContain('au-inst-batchelor-institute-specialist-public');
  });

  it('generates a Foundation node per AU field, plus the generic Arts/Science tracks', () => {
    const foundationNodeIds = graph.nodes.filter((n) => n.id.startsWith('au-foundation-')).map((n) => n.id);
    expect(foundationNodeIds).toContain('au-foundation-medicine');
    expect(foundationNodeIds).toContain('au-foundation-arts-track');
    expect(foundationNodeIds).toContain('au-foundation-science-track');
    expect(graph.edges.some((e) => e.from === 'au-foundation-medicine' && e.to === 'au-degree-medicine')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'au-foundation-science-track' && e.to === 'au-degree-medicine')).toBe(true);
  });

  it('AU Foundation (Arts track) cannot progress into Science/Engineering/Healthcare degrees, unlike the Science track', () => {
    expect(graph.edges.some((e) => e.from === 'au-foundation-arts-track' && e.to === 'au-degree-medicine')).toBe(false);
    expect(graph.edges.some((e) => e.from === 'au-foundation-science-track' && e.to === 'au-degree-medicine')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'au-foundation-arts-track' && e.to === 'au-degree-business')).toBe(true);
  });

  it('derives Melbourne Computer Science offering as A$50k/yr, A$150k total, RM465k', () => {
    const edge = graph.edges.find((e) => e.from === 'au-degree-compsci' && e.to === 'au-inst-university-of-melbourne');
    expect(edge?.offeringAnnualAUD).toBe(50000);
    expect(edge?.offeringCostAUD).toBe(150000);
    expect(edge?.offeringCostMYR).toBe(465000);
    expect(edge?.offeringDurationMonths).toBe(36);
  });

  it('derives PhD duration as 42 months everywhere (3.5 years)', () => {
    const phdEdges = graph.edges.filter((e) => e.from.startsWith('au-phd-'));
    expect(phdEdges.length).toBeGreaterThan(0);
    expect(phdEdges.every((e) => e.offeringDurationMonths === 42)).toBe(true);
  });

  it("wires each offering's real scholarship_pct (fees.json/foundation.json/postgraduate.json) onto its edge", () => {
    const degreeEdge = graph.edges.find((e) => e.from === 'au-degree-medicine' && e.to === 'au-inst-university-of-melbourne');
    expect(degreeEdge?.offeringScholarshipPct).toBe(15);
    expect(degreeEdge?.offeringCostMYR).toBe(1488000); // gross total_rm, not net_total_rm

    const foundationEdge = graph.edges.find(
      (e) => e.from === 'au-foundation-medicine' && e.to === 'au-inst-university-of-melbourne',
    );
    expect(foundationEdge?.offeringScholarshipPct).toBe(10);

    const masterEdge = graph.edges.find((e) => e.from === 'au-master-medicine' && e.to === 'au-inst-university-of-melbourne');
    expect(masterEdge?.offeringScholarshipPct).toBe(13);
    expect(masterEdge?.offeringCostMYR).toBe(223200); // masters_total_rm, not the 194184 masters_net_rm
  });

  it('PhD edges carry no offeringScholarshipPct — postgraduate.json has no sourced PhD scholarship figure, so none is fabricated', () => {
    const phdEdges = graph.edges.filter((e) => e.from.startsWith('au-phd-'));
    expect(phdEdges.length).toBeGreaterThan(0);
    expect(phdEdges.every((e) => e.offeringScholarshipPct === undefined)).toBe(true);
  });

  it("fixes AU Master's duration at 18 months (1.5 years) everywhere", () => {
    const masterNodes = graph.nodes.filter((n) => n.id.startsWith('au-master-'));
    expect(masterNodes.length).toBeGreaterThan(0);
    expect(masterNodes.every((n) => n.duration?.minMonths === 18 && n.duration?.maxMonths === 18)).toBe(true);
  });

  it('every generated node is tagged MY origin / AU destination', () => {
    expect(graph.nodes.every((n) => n.countryOrigin === 'MY' && n.countryDestination === 'AU')).toBe(true);
  });

  it('produces a reasonable total node/edge count', () => {
    expect(graph.nodes.length).toBeGreaterThan(100);
    expect(graph.edges.length).toBeGreaterThan(500);
  });

  it('universities.json has exactly 8 Go8, 3 Private, 42 total (SPEC_Australia.md golden check 4)', () => {
    expect(auUniversities).toHaveLength(42);
    expect(auUniversities.filter((u) => u.go8)).toHaveLength(8);
    expect(auUniversities.filter((u) => u.sector === 'Private')).toHaveLength(3);
  });

  it('scholarship_pct in fees.json respects the Go8 10-15 / non-Go8 20-25 split (golden check 3)', () => {
    for (const field of Object.keys(auFees)) {
      for (const [uniName, entry] of Object.entries(auFees[field])) {
        if (!entry.offered || entry.scholarship_pct === undefined) continue;
        const uni = auUniversities.find((u) => u.name === uniName);
        if (uni?.go8) {
          expect(entry.scholarship_pct).toBeGreaterThanOrEqual(10);
          expect(entry.scholarship_pct).toBeLessThanOrEqual(15);
        } else {
          expect(entry.scholarship_pct).toBeGreaterThanOrEqual(20);
          expect(entry.scholarship_pct).toBeLessThanOrEqual(25);
        }
      }
    }
  });

  describe('Navitas Pathway Programme', () => {
    const whitelist = [
      'au-inst-edith-cowan-university-ecu',
      'au-inst-curtin-university',
      'au-inst-deakin-university',
      'au-inst-la-trobe-university',
      'au-inst-adelaide-university',
    ];

    it('generates au-foundation-navitas with exactly the 5-university whitelist as its institution edges', () => {
      const node = graph.nodes.find((n) => n.id === 'au-foundation-navitas');
      expect(node).toBeDefined();
      expect(node?.institutionCount).toBe(5);
      const instIds = graph.edges.filter((e) => e.from === 'au-foundation-navitas' && e.to.startsWith('au-inst-')).map((e) => e.to);
      expect(instIds.sort()).toEqual([...whitelist].sort());
    });

    it('wires entry edges from spm/igcse/ibmyp into au-foundation-navitas, same as the regular Foundation route', () => {
      for (const secondaryId of ['spm', 'igcse', 'ibmyp']) {
        expect(graph.edges.find((e) => e.from === secondaryId && e.to === 'au-foundation-navitas')).toBeDefined();
      }
    });

    it('generates au-degree-navitas-business reachable only from au-foundation-navitas, with all 5 whitelisted institution edges', () => {
      const node = graph.nodes.find((n) => n.id === 'au-degree-navitas-business');
      expect(node).toBeDefined();
      expect(graph.edges.find((e) => e.from === 'au-foundation-navitas' && e.to === 'au-degree-navitas-business')).toBeDefined();
      const instIds = graph.edges
        .filter((e) => e.from === 'au-degree-navitas-business' && e.to.startsWith('au-inst-'))
        .map((e) => e.to)
        .sort();
      expect(instIds).toEqual([...whitelist].sort());
    });

    it('never generates a Navitas degree node for Medicine/Veterinary/Dentistry/Pharmacy', () => {
      for (const fieldId of ['medicine', 'vetmed', 'dentistry', 'pharmacy']) {
        expect(graph.nodes.find((n) => n.id === `au-degree-navitas-${fieldId}`)).toBeUndefined();
      }
    });

    it('a Navitas institution edge carries the raw full offering (no advancedStandingMonths anywhere in the Navitas subgraph — it grants no credit)', () => {
      const edge = graph.edges.find((e) => e.from === 'au-degree-navitas-business' && e.to.startsWith('au-inst-'));
      expect(edge?.offeringDurationMonths).toBeGreaterThan(0);
      expect(edge?.advancedStandingMonths).toBeUndefined();
      const entryEdge = graph.edges.find((e) => e.from === 'au-foundation-navitas' && e.to === 'au-degree-navitas-business');
      expect(entryEdge?.advancedStandingMonths).toBeUndefined();
    });
  });
});
