import { describe, expect, it } from 'vitest';
import { parsePreference, resolveView } from './useViewMode';

describe('resolveView', () => {
  it('follows the screen width when the preference is auto', () => {
    expect(resolveView('auto', true)).toBe('mobile');
    expect(resolveView('auto', false)).toBe('desktop');
  });

  it('an explicit choice wins over the screen width', () => {
    expect(resolveView('desktop', true)).toBe('desktop');
    expect(resolveView('mobile', false)).toBe('mobile');
  });
});

describe('parsePreference', () => {
  it('reads back a stored choice', () => {
    expect(parsePreference('mobile')).toBe('mobile');
    expect(parsePreference('desktop')).toBe('desktop');
  });

  it('treats nothing stored, or anything unrecognised, as auto', () => {
    expect(parsePreference(null)).toBe('auto');
    expect(parsePreference('')).toBe('auto');
    expect(parsePreference('tablet')).toBe('auto');
  });
});
