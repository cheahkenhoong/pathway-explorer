import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { destinationsFor, fieldsOfStudyFor, resolveTransferRouteChain, transferRoutes, transferRoutesFor } from './transferPathways';
import type { TransferRouteRecord } from './transferPathways';

const CATEGORIES: TransferRouteRecord['category'][] = ['Guaranteed Transfer', 'Foreign Award', 'Precedent'];
const index = buildIndex(graph);

describe('transfer pathway prototype data', () => {
  it('has unique ids and the fields every card needs', () => {
    expect(new Set(transferRoutes.map((r) => r.id)).size).toBe(transferRoutes.length);
    for (const r of transferRoutes) {
      expect(r.fieldOfStudy, r.id).toBeTruthy();
      expect(r.homeUniversity, r.id).toBeTruthy();
      expect(r.awardedBy, r.id).toBeTruthy();
      expect(r.totalYears, r.id).toBeGreaterThan(0);
      expect(r.progressionRequirement, r.id).toBeTruthy();
    }
  });

  it('adds up: pre-U + local + overseas years equal the total, and the split matches the stages', () => {
    for (const r of transferRoutes) {
      const sum = (r.preU?.years ?? 0) + r.localStage.years + (r.overseasStage?.years ?? 0);
      expect(sum, r.id).toBeCloseTo(r.totalYears, 5);
      const [local, abroad] = r.split.split('+').map(Number);
      expect(local, r.id).toBeCloseTo(r.localStage.years, 5);
      expect(abroad, r.id).toBeCloseTo(r.overseasStage?.years ?? 0, 5);
    }
  });

  it('keeps every category rich enough to explore: at least 2 routes for each field in each country', () => {
    for (const category of CATEGORIES) {
      for (const field of fieldsOfStudyFor(category)) {
        for (const destination of destinationsFor(category)) {
          expect(transferRoutesFor(category, field, destination).length, `${category} / ${field} / ${destination}`).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('shows the whole category when no field or destination is chosen ("All")', () => {
    for (const category of CATEGORIES) {
      expect(transferRoutesFor(category, null).length).toBe(transferRoutes.filter((r) => r.category === category).length);
    }
  });

  it('turns every route into a placeable chain', () => {
    for (const r of transferRoutes) expect(resolveTransferRouteChain(r, index), r.id).not.toBeNull();
  });

  it('lists each Foreign Award route with a destination country and no transfer stage', () => {
    const awards = transferRoutes.filter((r) => r.category === 'Foreign Award');
    expect(awards.length).toBeGreaterThanOrEqual(40);
    for (const r of awards) {
      expect(r.overseasStage, r.id).toBeNull();
      expect(['UK', 'Australia'], r.id).toContain(r.country);
    }
  });
});
