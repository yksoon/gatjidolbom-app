import { act, renderHook } from '@testing-library/react-native';
import { DONE_PULSE_MS, useDonePulse } from '@/hooks/useDonePulse';

describe('useDonePulse', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  it('1300ms 뒤 숨김, 연속 show 는 타이머 재시작', async () => {
    const { result } = await renderHook(() => useDonePulse());
    expect(result.current.visible).toBe(false);
    await act(async () => { result.current.show(); });
    expect(result.current.visible).toBe(true);
    expect(result.current.pulseKey).toBe(1);
    await act(async () => { jest.advanceTimersByTime(1000); });
    await act(async () => { result.current.show(); });
    expect(result.current.pulseKey).toBe(2);
    await act(async () => { jest.advanceTimersByTime(DONE_PULSE_MS - 1); });
    expect(result.current.visible).toBe(true);
    await act(async () => { jest.advanceTimersByTime(1); });
    expect(result.current.visible).toBe(false);
  });
});
