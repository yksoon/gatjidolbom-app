import { railModeFor } from '@/theme/layout';

describe('railModeFor', () => {
  it('Duo 프리셋(오른쪽 62)은 레일', () => {
    expect(railModeFor({ top: 0, right: 62, bottom: 0, left: 0 }, 'ios')).toBe(true);
    expect(railModeFor({ top: 0, right: 62, bottom: 0, left: 0 }, 'web')).toBe(true);
  });
  it('일반 iPhone 가로·Android·0 insets 는 아님', () => {
    expect(railModeFor({ top: 0, right: 59, bottom: 21, left: 59 }, 'ios')).toBe(false);
    expect(railModeFor({ top: 0, right: 48, bottom: 0, left: 0 }, 'android')).toBe(false);
    expect(railModeFor({ top: 0, right: 0, bottom: 0, left: 0 }, 'ios')).toBe(false);
  });
});
