import { refreshHaptic } from '@/native/haptics';

describe('haptics 웹 스텁', () => {
  it('예외 없이 no-op', () => {
    expect(() => refreshHaptic()).not.toThrow();
  });
});
