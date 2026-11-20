import { afterEach, describe, expect, it } from 'vitest';
import { getDemoView, setDemoView, showsNamedCounsellor } from './useDemoCounsellor';

describe('demo counsellor view', () => {
  afterEach(() => setDemoView('auto'));

  it('starts on auto and can be changed', () => {
    expect(getDemoView()).toBe('auto');
    setDemoView('counsellor');
    expect(getDemoView()).toBe('counsellor');
    setDemoView('general');
    expect(getDemoView()).toBe('general');
  });

  it('auto follows real registration', () => {
    expect(showsNamedCounsellor('auto', false)).toBe(false);
    expect(showsNamedCounsellor('auto', true)).toBe(true);
  });

  it('a forced view wins over real registration, in both directions', () => {
    expect(showsNamedCounsellor('counsellor', false)).toBe(true);
    expect(showsNamedCounsellor('general', true)).toBe(false);
  });
});
