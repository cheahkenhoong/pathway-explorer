import { describe, expect, it } from 'vitest';
import { toggleOnePerCard } from './fieldRoutesView';
import type { RankedRoute } from './recommendTypes';

const route = (id: string, finalUniId: string, intent = 'local') => ({ candidate: { id, finalUniId, intent } }) as unknown as RankedRoute;
const ids = (m: Map<string, RankedRoute>) => [...m.keys()];

describe('toggleOnePerCard', () => {
  it('keeps one tick per university card, so none is left out of sight', () => {
    const afterFoundation = toggleOnePerCard(new Map(), route('foundation', 'sunway'));
    expect(ids(toggleOnePerCard(afterFoundation, route('preu', 'sunway')))).toEqual(['preu']);
  });
  it('unticks on a second tap', () => {
    const one = toggleOnePerCard(new Map(), route('preu', 'sunway'));
    expect(ids(toggleOnePerCard(one, route('preu', 'sunway')))).toEqual([]);
  });
  it('leaves other universities and other ways of studying ticked', () => {
    let s = toggleOnePerCard(new Map(), route('a', 'sunway'));
    s = toggleOnePerCard(s, route('b', 'taylors'));
    s = toggleOnePerCard(s, route('c', 'sunway', 'transfer'));
    expect(ids(s)).toEqual(['a', 'b', 'c']);
  });
});
