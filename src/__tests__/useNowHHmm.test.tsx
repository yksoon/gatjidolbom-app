import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { useNowHHmm } from '@/hooks/useNowHHmm';

describe('useNowHHmm', () => {
  beforeEach(() => { jest.useFakeTimers(); jest.setSystemTime(new Date('2026-12-20T03:59:30Z')); }); // KST 12:59:30
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

  it('다음 분 경계에 갱신하고 언마운트하면 타이머·구독을 정리한다', async () => {
    const remove = jest.fn();
    const spy = jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove } as never);
    const { result, unmount } = await renderHook(() => useNowHHmm());
    expect(result.current).toBe('12:59');
    await act(async () => { jest.advanceTimersByTime(31000); });
    expect(result.current).toBe('13:00');
    await unmount();
    expect(remove).toHaveBeenCalled();
    const afterUnmount = jest.getTimerCount();
    await act(async () => { jest.advanceTimersByTime(180000); });
    expect(jest.getTimerCount()).toBeLessThanOrEqual(afterUnmount); // 더 이상 다음 틱을 예약하지 않는다
    expect(spy).toHaveBeenCalled();
  });

  it('active 복귀 시 즉시 갱신', async () => {
    let cb: (s: string) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, f: (s: string) => void) => { cb = f; return { remove: jest.fn() }; }) as never);
    const { result } = await renderHook(() => useNowHHmm());
    jest.setSystemTime(new Date('2026-12-20T05:10:00Z'));
    await act(async () => { cb('active'); });
    expect(result.current).toBe('14:10');
  });
});
