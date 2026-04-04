import { describe, it, expect } from 'vitest';
import fc from 'fast-check';

describe('Project setup smoke test', () => {
  it('vitest runs correctly', () => {
    expect(1 + 1).toBe(2);
  });

  it('fast-check is available', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer(), (a, b) => {
        expect(a + b).toBe(b + a);
      }),
    );
  });

  it('jsdom environment is active', () => {
    expect(typeof document).toBe('object');
    expect(typeof window).toBe('object');
  });
});
