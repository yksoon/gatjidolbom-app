import { buildLayoutLine } from '@/lib/diagnostics';
import { railModeFor } from '@/theme/layout';

describe('railModeFor', () => {
  it('Duo 프리셋(오른쪽 62)은 레일', () => {
    expect(railModeFor({ top: 0, right: 62, bottom: 0, left: 0 }, 'ios')).toBe(true);
    expect(railModeFor({ top: 0, right: 62, bottom: 0, left: 0 }, 'web')).toBe(true);
  });
  it('오른쪽만 있고 아래 inset 20 도 레일', () => {
    expect(railModeFor({ top: 0, right: 30, bottom: 20, left: 0 }, 'ios')).toBe(true);
    expect(railModeFor({ top: 0, right: 23, bottom: 0, left: 0 }, 'ios')).toBe(false);
  });
  it('일반 iPhone 가로·Android·0 insets 는 아님', () => {
    expect(railModeFor({ top: 0, right: 59, bottom: 21, left: 59 }, 'ios')).toBe(false);
    expect(railModeFor({ top: 0, right: 48, bottom: 0, left: 0 }, 'android')).toBe(false);
    expect(railModeFor({ top: 0, right: 0, bottom: 0, left: 0 }, 'ios')).toBe(false);
  });
});
describe('buildLayoutLine', () => {
  it('형식', () => {
    expect(buildLayoutLine({ width: 466, height: 678, insets: { top: 0, right: 62, bottom: 20, left: 0 }, rail: true, split: false }))
      .toBe('[diag] layout win=466x678 insets=0/62/20/0 rail=1 split=0');
  });
});
