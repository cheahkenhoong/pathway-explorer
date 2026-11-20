import { describe, expect, it } from 'vitest';
import { generateUkFieldGraph } from './generateUkFieldGraph';

describe('generateUkFieldGraph sanity', () => {
  const graph = generateUkFieldGraph();

  it('wires a MY degree -> UK Master\'s bridge edge for a Malaysia 32-field-expansion field', () => {
    // vetmed only exists in the MY graph once the 32-field dataset is in place — this edge is
    // generated automatically by institutionsOffering('vetmed', 'degree', myFees) going non-empty,
    // not by anything in this file, so it's a regression guard on that cross-graph activation.
    const edge = graph.edges.find((e) => e.from === 'degree-vetmed' && e.to === 'uk-master-vetmed');
    expect(edge).toBeDefined();
  });

  it('produces 44 uk-inst institution nodes', () => {
    expect(graph.nodes.filter((n) => n.type === 'institution')).toHaveLength(44);
  });

  it('vetmed is offered at exactly the 7 real vet schools', () => {
    const offeringInstIds = graph.edges
      .filter((e) => e.from === 'uk-degree-vetmed' && e.to.startsWith('uk-inst-'))
      .map((e) => e.to)
      .sort();
    expect(offeringInstIds).toEqual(
      [
        'uk-inst-university-of-bristol',
        'uk-inst-university-of-cambridge',
        'uk-inst-university-of-edinburgh',
        'uk-inst-university-of-glasgow',
        'uk-inst-university-of-liverpool',
        'uk-inst-university-of-nottingham',
        'uk-inst-university-of-lancashire',
      ].sort(),
    );
  });

  it('does not offer the Foundation Year at Oxford or Cambridge (field-specific or generic Arts/Science tracks)', () => {
    const foundationInstIds = graph.edges.filter((e) => e.from.startsWith('uk-foundation-')).map((e) => e.to);
    expect(foundationInstIds.length).toBeGreaterThan(0);
    expect(foundationInstIds).not.toContain('uk-inst-university-of-oxford');
    expect(foundationInstIds).not.toContain('uk-inst-university-of-cambridge');
  });

  it('generates a Foundation node per UK field, plus the generic Arts/Science tracks', () => {
    const foundationNodeIds = graph.nodes.filter((n) => n.id.startsWith('uk-foundation-')).map((n) => n.id);
    expect(foundationNodeIds).toContain('uk-foundation-medicine');
    expect(foundationNodeIds).toContain('uk-foundation-arts-track');
    expect(foundationNodeIds).toContain('uk-foundation-science-track');
    expect(graph.edges.some((e) => e.from === 'uk-foundation-medicine' && e.to === 'uk-degree-medicine')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'uk-foundation-science-track' && e.to === 'uk-degree-medicine')).toBe(true);
  });

  it('UK Foundation (Arts track) cannot progress into Science/Engineering/Healthcare degrees, unlike the Science track', () => {
    expect(graph.edges.some((e) => e.from === 'uk-foundation-arts-track' && e.to === 'uk-degree-medicine')).toBe(false);
    expect(graph.edges.some((e) => e.from === 'uk-foundation-science-track' && e.to === 'uk-degree-medicine')).toBe(true);
    expect(graph.edges.some((e) => e.from === 'uk-foundation-arts-track' && e.to === 'uk-degree-business')).toBe(true);
  });

  it('derives Oxford Computer Science duration as 36 months (120000/40000)', () => {
    const edge = graph.edges.find((e) => e.from === 'uk-degree-compsci' && e.to === 'uk-inst-university-of-oxford');
    expect(edge?.offeringDurationMonths).toBe(36);
  });

  it('derives Oxford Medicine duration as 60 months (247000/49400)', () => {
    const edge = graph.edges.find((e) => e.from === 'uk-degree-medicine' && e.to === 'uk-inst-university-of-oxford');
    expect(edge?.offeringDurationMonths).toBe(60);
  });

  it('LSE Master\'s annual fee is £38,000', () => {
    const edge = graph.edges.find((e) => e.from.startsWith('uk-master-') && e.to === 'uk-inst-london-school-of-economics');
    expect(edge?.offeringAnnualGBP).toBe(38000);
  });

  it('derives PhD duration as 42 months everywhere (3.5 years)', () => {
    const phdEdges = graph.edges.filter((e) => e.from.startsWith('uk-phd-'));
    expect(phdEdges.length).toBeGreaterThan(0);
    expect(phdEdges.every((e) => e.offeringDurationMonths === 42)).toBe(true);
  });

  it("wires each offering's real scholarship_pct (fees.json/foundation.json/postgraduate.json) onto its edge, not just the gross cost", () => {
    const degreeEdge = graph.edges.find((e) => e.from === 'uk-degree-medicine' && e.to === 'uk-inst-anglia-ruskin-university');
    expect(degreeEdge?.offeringScholarshipPct).toBe(5);
    expect(degreeEdge?.offeringCostMYR).toBe(1064000); // gross total_rm, not net_total_rm

    const foundationEdge = graph.edges.find(
      (e) => e.from === 'uk-foundation-medicine' && e.to === 'uk-inst-university-of-west-london',
    );
    expect(foundationEdge?.offeringScholarshipPct).toBe(5);
  });

  it("wires masters_scholarship_pct onto Master's edges, and derives offeringCostMYR from the GROSS masters_total_rm (not masters_net_rm — the scholarship is shown as a visible deduction, not baked silently into the total)", () => {
    const masterEdge = graph.edges.find(
      (e) => e.from === 'uk-master-pharmacy' && e.to === 'uk-inst-university-of-west-london',
    );
    expect(masterEdge?.offeringScholarshipPct).toBe(8);
    expect(masterEdge?.offeringCostMYR).toBe(95200); // masters_total_rm, not the 87584 masters_net_rm
  });

  it('PhD edges carry no offeringScholarshipPct — postgraduate.json has no sourced PhD scholarship figure, so none is fabricated', () => {
    const phdEdges = graph.edges.filter((e) => e.from.startsWith('uk-phd-'));
    expect(phdEdges.length).toBeGreaterThan(0);
    expect(phdEdges.every((e) => e.offeringScholarshipPct === undefined)).toBe(true);
  });

  it('every generated node is tagged MY origin / UK destination', () => {
    expect(graph.nodes.every((n) => n.countryOrigin === 'MY' && n.countryDestination === 'UK')).toBe(true);
  });

  it('produces a reasonable total node/edge count', () => {
    expect(graph.nodes.length).toBeGreaterThan(100);
    expect(graph.edges.length).toBeGreaterThan(500);
  });

  describe('UK Top-Up Programme', () => {
    it('generates uk-degree-topup-business with the 20 real non-Russell-Group offering institutions, no Russell Group ones', () => {
      const topUpNode = graph.nodes.find((n) => n.id === 'uk-degree-topup-business');
      expect(topUpNode).toBeDefined();
      expect(topUpNode?.institutionCount).toBe(20);

      const instIds = graph.edges
        .filter((e) => e.from === 'uk-degree-topup-business' && e.to.startsWith('uk-inst-'))
        .map((e) => e.to);
      expect(instIds.length).toBe(20);
      expect(instIds).not.toContain('uk-inst-university-of-oxford');
      expect(instIds).not.toContain('uk-inst-imperial-college-london');
      expect(instIds).not.toContain('uk-inst-university-college-london');
      expect(instIds).not.toContain('uk-inst-london-school-of-economics');
    });

    it('wires a 24-month advancedStandingMonths credit from diploma-business, distinct from the generic 12-month route', () => {
      const topUpEdge = graph.edges.find((e) => e.from === 'diploma-business' && e.to === 'uk-degree-topup-business');
      expect(topUpEdge?.advancedStandingMonths).toBe(24);

      const genericEdge = graph.edges.find((e) => e.from === 'diploma-business' && e.to === 'uk-degree-business');
      expect(genericEdge?.advancedStandingMonths).toBe(12);
    });

    it('does not generate a Top-Up node for a field outside the eligible list (e.g. medicine)', () => {
      expect(graph.nodes.find((n) => n.id === 'uk-degree-topup-medicine')).toBeUndefined();
    });

    it("carries the RAW full 36-month/full-cost offering on each Top-Up institution edge — proration happens at display time via advancedStandingMonths, not baked into the data", () => {
      const edge = graph.edges.find((e) => e.from === 'uk-degree-topup-business' && e.to.startsWith('uk-inst-'));
      expect(edge?.offeringDurationMonths).toBe(36);
      expect(edge?.offeringCostMYR).toBeGreaterThan(0);
    });

    it('generates a Top-Up node for the 3 eligible fields with real MY diploma fee data (business/compsci/arts)', () => {
      for (const fieldId of ['business', 'compsci', 'arts']) {
        expect(graph.nodes.find((n) => n.id === `uk-degree-topup-${fieldId}`)).toBeDefined();
      }
    });

    it('generates no Top-Up node for the other 5 eligible-field-ids — fees.json has no MY diploma with an ok/subsidised status for hospitality/culinary/logistics/education/ece today, so institutionsOffering(...,\'diploma\',...) is empty for them, same gate the pre-existing generic 12-month credit edge already uses', () => {
      for (const fieldId of ['hospitality', 'culinary', 'logistics', 'education', 'ece']) {
        expect(graph.nodes.find((n) => n.id === `uk-degree-topup-${fieldId}`)).toBeUndefined();
        expect(graph.edges.find((e) => e.from === `diploma-${fieldId}` && e.to === `uk-degree-${fieldId}`)).toBeUndefined();
      }
    });
  });

  describe('Navitas Pathway Programme', () => {
    const whitelist = [
      'uk-inst-anglia-ruskin-university',
      'uk-inst-birmingham-city-university',
      'uk-inst-university-of-hertfordshire',
      'uk-inst-robert-gordon-university',
    ];

    it('generates uk-foundation-navitas with exactly the 4-university whitelist as its institution edges', () => {
      const node = graph.nodes.find((n) => n.id === 'uk-foundation-navitas');
      expect(node).toBeDefined();
      expect(node?.institutionCount).toBe(4);
      const instIds = graph.edges.filter((e) => e.from === 'uk-foundation-navitas' && e.to.startsWith('uk-inst-')).map((e) => e.to);
      expect(instIds.sort()).toEqual([...whitelist].sort());
    });

    it('wires entry edges from spm/igcse/ibmyp into uk-foundation-navitas, same as the regular Foundation route', () => {
      for (const secondaryId of ['spm', 'igcse', 'ibmyp']) {
        expect(graph.edges.find((e) => e.from === secondaryId && e.to === 'uk-foundation-navitas')).toBeDefined();
      }
    });

    it('generates uk-degree-navitas-business reachable only from uk-foundation-navitas, with institution edges a subset of the whitelist', () => {
      const node = graph.nodes.find((n) => n.id === 'uk-degree-navitas-business');
      expect(node).toBeDefined();
      expect(graph.edges.find((e) => e.from === 'uk-foundation-navitas' && e.to === 'uk-degree-navitas-business')).toBeDefined();
      const instIds = graph.edges.filter((e) => e.from === 'uk-degree-navitas-business' && e.to.startsWith('uk-inst-')).map((e) => e.to);
      expect(instIds.length).toBeGreaterThan(0);
      for (const id of instIds) expect(whitelist).toContain(id);
    });

    it('uk-degree-navitas-culinary only lists the 2 whitelisted universities that actually offer culinary (Birmingham City, Hertfordshire)', () => {
      const instIds = graph.edges
        .filter((e) => e.from === 'uk-degree-navitas-culinary' && e.to.startsWith('uk-inst-'))
        .map((e) => e.to)
        .sort();
      expect(instIds).toEqual(['uk-inst-birmingham-city-university', 'uk-inst-university-of-hertfordshire'].sort());
    });

    it('never generates a Navitas degree node for Medicine/Veterinary/Dentistry/Pharmacy', () => {
      for (const fieldId of ['medicine', 'vetmed', 'dentistry', 'pharmacy']) {
        expect(graph.nodes.find((n) => n.id === `uk-degree-navitas-${fieldId}`)).toBeUndefined();
      }
    });

    it('a Navitas institution edge carries the raw full offering (no advancedStandingMonths anywhere in the Navitas subgraph — it grants no credit)', () => {
      const edge = graph.edges.find((e) => e.from === 'uk-degree-navitas-business' && e.to.startsWith('uk-inst-'));
      expect(edge?.offeringDurationMonths).toBeGreaterThan(0);
      expect(edge?.advancedStandingMonths).toBeUndefined();
      const entryEdge = graph.edges.find((e) => e.from === 'uk-foundation-navitas' && e.to === 'uk-degree-navitas-business');
      expect(entryEdge?.advancedStandingMonths).toBeUndefined();
    });
  });
});
