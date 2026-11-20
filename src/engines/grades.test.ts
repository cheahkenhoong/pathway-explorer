import { describe, expect, it } from 'vitest';
import { meetsBandThreshold } from './grades';

describe('meetsBandThreshold', () => {
  it('reports the exact user-observed bug: "AAD" must NOT meet "BBB / ABC / AAC"', () => {
    // A summed-points comparison (the old bandPoints/parseBandThreshold approach) let this
    // through: A+A+D = 3+3+0 = 6, tying BBB's/ABC's own point total of 6 — even though AAD
    // matches none of BBB, ABC, or AAC as an actual grade profile (fails the D/C-level third
    // subject against every alternative).
    expect(meetsBandThreshold('AAD', 'BBB / ABC / AAC')).toBe(false);
  });

  it('accepts a real match against each listed alternative', () => {
    expect(meetsBandThreshold('BBB', 'BBB / ABC / AAC')).toBe(true);
    expect(meetsBandThreshold('ABC', 'BBB / ABC / AAC')).toBe(true);
    expect(meetsBandThreshold('AAC', 'BBB / ABC / AAC')).toBe(true);
    expect(meetsBandThreshold('CBA', 'BBB / ABC / AAC')).toBe(true); // order-independent
  });

  it('accepts anything strictly better than the required profile', () => {
    expect(meetsBandThreshold('AAA', 'BBB')).toBe(true);
    expect(meetsBandThreshold('AAB', 'BBB')).toBe(true);
  });

  it('rejects a profile with any subject below the matched alternative\'s required position', () => {
    expect(meetsBandThreshold('BBC', 'BBB')).toBe(false);
    expect(meetsBandThreshold('ABD', 'AAC')).toBe(false);
  });

  it('treats a dash-separated threshold as alternatives, same as slash', () => {
    expect(meetsBandThreshold('CCC', 'BBB-CCC')).toBe(true);
    expect(meetsBandThreshold('DDD', 'BBB-CCC')).toBe(false);
  });

  it('returns false when fewer subjects were entered than the threshold requires', () => {
    expect(meetsBandThreshold('AA', 'BBB')).toBe(false);
  });

  it('returns false for an empty or unparsable result', () => {
    expect(meetsBandThreshold('', 'BBB')).toBe(false);
  });
});
