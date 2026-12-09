import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { ABROAD_UPGRADES, MY_UPGRADES, NO_UPGRADE_FIELDS, isListedMove } from './transferNetwork';
import { buildCandidateIndex, onwardSourceOf } from './recommendCandidates';
import type { BuildInput } from './recommendCandidates';
import { ukUniversities as ukUnis } from './ukPathwayData';
import { auUniversities as auUnis } from './auPathwayData';

const index = buildIndex(graph);
const name = (id: string) => graph.nodes[id]?.name;
const topTier = new Set([...ukUnis.filter((u) => u.russell_group).map((u) => u.name), ...auUnis.filter((u) => u.go8).map((u) => u.name)]);
const build = (fieldId: string, focusInstId?: string, root = 'spm') => buildCandidateIndex({ index, fieldId, rootNodeId: root, resultsByLevel: {}, aggregateResultsByLevel: {}, includeUpgrades: true, focusInstId } as BuildInput);
const onward = (fieldId: string, inst: string) => build(fieldId, inst).candidates.filter((c) => onwardSourceOf(c) === inst);

describe('transfer network', () => {
  it('names only real universities', () => {
    for (const [source, targets] of [...Object.entries(MY_UPGRADES), ...Object.entries(ABROAD_UPGRADES)]) for (const id of [source, ...targets]) expect(name(id), id).toBeDefined();
  });
  it('only moves up a tier abroad: into Group of Eight or Russell Group, never out of them', () => {
    for (const [source, targets] of Object.entries(ABROAD_UPGRADES)) {
      expect(topTier.has(name(source)!), name(source)).toBe(false);
      for (const t of targets) {
        expect(topTier.has(name(t)!), name(t)).toBe(true);
        expect(t.slice(0, 3)).toBe(source.slice(0, 3));
      }
    }
  });
  it('takes Taylor\'s overseas, a lower-tier Malaysian university up, and RMIT to Melbourne', () => {
    const taylors = onward('business', 'inst-taylors');
    expect(taylors.length).toBeGreaterThan(5);
    expect(new Set(taylors.map((c) => c.dest))).toEqual(new Set(['UK', 'AU']));
    expect(onward('business', 'inst-apu').map((c) => c.finalUniId)).toContain('inst-taylors');
    const rmit = onward('business', 'au-inst-rmit-university');
    expect(rmit.map((c) => c.finalUniId)).toContain('au-inst-university-of-melbourne');
    // Only for a degree taken wholly abroad.
    for (const c of rmit) expect(c.stages.every((s) => s.location === 'AU')).toBe(true);
  });
  it("lists Taylor's own partners only", () => {
    const listed = onward('business', 'inst-taylors').filter((c) => !c.topUp && isListedMove('inst-taylors', c.finalUniId));
    expect(new Set(listed.map((c) => c.finalUniId)).size).toBeLessThanOrEqual(13);
    expect(isListedMove('inst-taylors', 'au-inst-university-of-melbourne')).toBe(false);
    expect(isListedMove('inst-taylors', 'uk-inst-university-of-sheffield')).toBe(true);
  });
  it('finishes a Malaysian Diploma with a final year in the UK, for the three fields that have it', () => {
    const topUps = build('business').candidates.filter((c) => c.topUp);
    expect(topUps.length).toBeGreaterThan(0);
    for (const c of topUps) {
      expect(c.stages.at(-1)!.graphNodeId).toBe('uk-degree-topup-business');
      expect(c.stages.at(-1)!.years).toBeLessThanOrEqual(1.5);
      expect(topTier.has(c.finalUniName)).toBe(false);
      expect(c.dataFlags).not.toContain('Diploma fee estimated');
    }
    expect(build('engineering').candidates.some((c) => c.topUp)).toBe(false);
  });
  it('leaves regulated courses out of the moves up a tier, and leaves other screens alone', () => {
    for (const f of NO_UPGRADE_FIELDS) expect(build(f).candidates.filter((c) => c.split && (c.dest === 'MY' || c.intent === 'overseas'))).toEqual([]);
    const plain = buildCandidateIndex({ index, fieldId: 'business', rootNodeId: 'spm', resultsByLevel: {}, aggregateResultsByLevel: {} } as BuildInput);
    expect(plain.candidates.some((c) => c.split && (c.dest === 'MY' || c.intent === 'overseas'))).toBe(false);
  });
  it('places a transfer as the first degree with the move under it', () => {
    const c = onward('business', 'au-inst-rmit-university')[0];
    expect(c.chain.at(-1)!.institution).toEqual({ kind: 'real', instId: 'au-inst-rmit-university' });
    expect(c.chain.at(-1)!.transfer).toMatchObject({ targetInstitutionId: c.finalUniId, targetCountry: 'AU' });
  });
});
