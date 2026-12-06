import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex, validNextSteps } from './traversal';
import { TYPE_BUCKET_BLURB, TYPE_BUCKET_LABEL, TYPE_BUCKET_ORDER, levelSummaries, startViewKind, typeBucketFor } from './stepBuckets';

const index = buildIndex(graph);
const next = (root: string) => validNextSteps(index, root);

describe('startViewKind: how the Start browsing list opens', () => {
  it('lists the levels after SPM, where there are several', () => {
    expect(startViewKind(next('spm'))).toBe('levels');
    expect(startViewKind(next('igcse'))).toBe('levels');
  });

  it('skips the level step after pre-university and a Science Foundation: one level, many programmes, several countries', () => {
    for (const root of ['a_level', 'stpm', 'uec', 'ibdp', 'ausmat', 'sace', 'foundation-science-track', 'foundation-arts-track']) {
      expect(startViewKind(next(root)), root).toBe('single');
    }
  });

  it('is level first after a Diploma or Foundation in a fixed field and after a Bachelor\'s, so every stage opens the same way', () => {
    for (const root of ['diploma-business', 'diploma-compsci', 'foundation-compsci', 'degree-compsci']) {
      expect(startViewKind(next(root)), root).toBe('levels');
    }
  });

  it('opens the same way when only Malaysia is offered (CIMP, MUFY, Matrikulasi): the one level, then how to find it', () => {
    for (const root of ['cimp', 'mufy', 'matrikulasi']) expect(startViewKind(next(root).filter((o) => o.node.type !== 'institution')), root).toBe('single');
  });

  it('is "none" for a lone group of just a few options', () => {
    expect(startViewKind(next('certificate-vocational').filter((o) => o.node.type !== 'institution'))).toBe('none');
    expect(startViewKind(next('master-health').filter((o) => o.node.type !== 'institution'))).toBe('none');
  });
});

describe('levelSummaries', () => {
  it('counts the options per level and country after SPM, in the display order', () => {
    const s = levelSummaries(next('spm'), 'ALL');
    const byBucket = Object.fromEntries(s.map((l) => [l.bucket, l]));
    expect(s.map((l) => l.bucket)).toEqual(TYPE_BUCKET_ORDER.filter((b) => byBucket[b]));
    expect(Object.keys(byBucket['foundation'].byCountry).sort()).toEqual(['AU', 'MY', 'UK']);
    expect(Object.keys(byBucket['preu'].byCountry)).toEqual(['MY']);
    expect(Object.keys(byBucket['diploma'].byCountry)).toEqual(['MY']);
    expect(byBucket['foundation'].total).toBe(Object.values(byBucket['foundation'].byCountry).reduce((n, x) => n + (x ?? 0), 0));
  });

  it('narrows to one country and drops the levels that country does not have', () => {
    const uk = levelSummaries(next('spm'), 'UK');
    expect(uk.every((l) => Object.keys(l.byCountry).join() === 'UK')).toBe(true);
    expect(uk.map((l) => l.bucket)).not.toContain('preu');
    expect(uk.map((l) => l.bucket)).toContain('foundation');
  });

  it('adds up to every option', () => {
    const all = levelSummaries(next('spm'), 'ALL').reduce((n, l) => n + l.total, 0);
    expect(all).toBe(next('spm').length);
  });
});

describe('level wording', () => {
  it('has a label and a plain line for every level, and files an option under exactly one', () => {
    for (const b of TYPE_BUCKET_ORDER) {
      expect(TYPE_BUCKET_LABEL[b]).toBeTruthy();
      expect(TYPE_BUCKET_BLURB[b]).toBeTruthy();
    }
    for (const o of next('spm')) expect(TYPE_BUCKET_ORDER).toContain(typeBucketFor(o));
  });
});
