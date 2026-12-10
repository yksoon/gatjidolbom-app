import { createAutoRefresh } from '@/lib/autoRefresh';
import { makeKst } from '@/domain/kst';

function setup(start = makeKst(2026, 12, 10, 23, 50)) {
  let t = start.getTime();
  const now = () => new Date(t);
  const advance = (ms: number) => {
    t += ms;
    jest.advanceTimersByTime(ms);
  };
  const refresh = jest.fn(async () => {});
  const onDayChange = jest.fn();
  const ar = createAutoRefresh({ refresh, now, onDayChange });
  return { ar, refresh, onDayChange, advance };
}

describe('autoRefresh', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('자정을 넘기면 onDayChange 1회 + refresh 1회', async () => {
    const { refresh, onDayChange, advance } = setup(makeKst(2026, 12, 10, 23, 59));
    advance(2 * 60_000);
    await Promise.resolve();
    expect(onDayChange).toHaveBeenCalledTimes(1);
    expect(onDayChange).toHaveBeenCalledWith('2026-12-11');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('복귀 시 refresh 1회, 30초 안의 재복귀는 생략', async () => {
    const { ar, refresh, advance } = setup(makeKst(2026, 12, 10, 12, 0));
    ar.onBackground();
    advance(60_000);
    ar.onForeground();
    await Promise.resolve();
    expect(refresh).toHaveBeenCalledTimes(1);
    ar.onBackground();
    advance(10_000);
    ar.onForeground();
    await Promise.resolve();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('백그라운드 중에는 interval 이 실행되지 않는다', () => {
    const { ar, refresh, advance } = setup(makeKst(2026, 12, 10, 12, 0));
    ar.onBackground();
    advance(20 * 60_000);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('포그라운드 5분 주기로 refresh', async () => {
    const { refresh, advance } = setup(makeKst(2026, 12, 10, 12, 0));
    advance(5 * 60_000);
    await Promise.resolve();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('inflight 중 중복 호출은 refresh 1회', async () => {
    let release: () => void = () => {};
    const refresh = jest.fn(() => new Promise<void>((r) => { release = r; }));
    const t0 = makeKst(2026, 12, 10, 12, 0).getTime();
    let t = t0;
    const ar = createAutoRefresh({ refresh, now: () => new Date(t) });
    t += 60_000;
    ar.onForeground();
    ar.tick();
    ar.onForeground();
    expect(refresh).toHaveBeenCalledTimes(1);
    release();
    await Promise.resolve();
  });

  it('dispose 후에는 아무 동작도 하지 않는다', () => {
    const { ar, refresh, onDayChange, advance } = setup(makeKst(2026, 12, 10, 23, 59));
    ar.dispose();
    advance(30 * 60_000);
    ar.onForeground();
    ar.tick();
    expect(refresh).not.toHaveBeenCalled();
    expect(onDayChange).not.toHaveBeenCalled();
  });
});
