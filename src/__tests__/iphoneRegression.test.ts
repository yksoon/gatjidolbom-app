import { layoutModeFor, railModeFor } from '@/theme/layout';

describe('일반 iPhone 회귀: rail=false, split=false, 세로 잠금', () => {
  it.each([
    ['17 Pro 세로', 402, 874, { top: 62, right: 0, bottom: 34, left: 0 }, false],
    ['Pro Max 세로', 440, 956, { top: 62, right: 0, bottom: 34, left: 0 }, false],
    ['SE 세로', 375, 667, { top: 20, right: 0, bottom: 0, left: 0 }, false],
    ['일반 iPhone 가로', 874, 402, { top: 0, right: 62, bottom: 21, left: 62 }, false],
  ])('%s %ix%i', (_n, w, h, insets, rotate) => {
    expect(railModeFor(insets, 'ios')).toBe(false);
    expect(layoutModeFor(w, h)).toEqual({ split: false, allowRotate: rotate });
  });
});
