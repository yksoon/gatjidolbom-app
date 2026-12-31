import { QUICK_ACTIONS_DEBOUNCE_MS, buildShortcutItems, pickQuickActions, shortcutItemsKey } from '@/domain/quickActions';
import { setSpaceTimeZone } from '@/domain/kst';
import type { CheckinLog, ScheduleItem } from '@/domain/types';
import { createQuickActionsSync } from '@/lib/quickActionsSync';
import { handleShortcut, parseShortcutParams, type ShortcutDeps, type ShortcutOutcome } from '@/lib/quickActionHandler';
import type { QuickActionsBridge } from '@/native/quickActions';

const item = (id: string, time: string, over: Partial<ScheduleItem> = {}): ScheduleItem => ({
  id, space_id: 's1', title: `T${id}`, category: 'nap', schedule_type: 'recurring', scheduled_time: time, scheduled_date: null,
  recurrence_days: [0, 1, 2, 3, 4, 5, 6], is_active: true, created_at: '2026-12-01T00:00:00Z', window_minutes: null, ...over,
} as ScheduleItem);
const log = (itemId: string, at: string): CheckinLog => ({ id: `l-${itemId}`, schedule_item_id: itemId, checked_at: at } as unknown as CheckinLog);
const at = (hhmm: string) => new Date(`2026-12-31T${hhmm}:00+09:00`);
const ids = (r: ReturnType<typeof pickQuickActions>) => r.map((p) => p.itemId);

beforeEach(() => setSpaceTimeZone('Asia/Seoul'));

describe('pickQuickActions 선정 규칙', () => {
  const sched = [item('a', '06:00'), item('b', '08:00'), item('c', '10:00'), item('d', '14:00'), item('e', '18:00')];
  test('지난 것·다가오는 것이 모두 있으면 가장 최근에 지난 1개 + 가장 가까운 다가오는 1개(시간순)', () => {
    expect(ids(pickQuickActions(sched, [], at('11:00')))).toEqual(['c', 'd']);
  });
  test('지난 일정이 없으면 다가오는 가장 가까운 2개', () => {
    expect(ids(pickQuickActions(sched, [], at('05:00')))).toEqual(['a', 'b']);
  });
  test('다가오는 일정이 없으면 가장 최근에 지난 2개', () => {
    expect(ids(pickQuickActions(sched, [], at('23:00')))).toEqual(['d', 'e']);
  });
  test('완료한 일정은 제외하고, 내일 일정·비활성은 넣지 않는다', () => {
    const logs = [log('c', '2026-12-31T01:30:00Z')];
    const s = [...sched, item('x', '12:00', { schedule_type: 'one_off', recurrence_days: null, scheduled_date: '2027-01-01' }), item('y', '12:30', { is_active: false })];
    expect(ids(pickQuickActions(s, logs, at('11:00')))).toEqual(['b', 'd']);
  });
  test('진행 중인 창은 다가오는 쪽, 끝난 창은 지난 쪽', () => {
    const s = [item('w', '09:00', { window_minutes: 120 }), item('p', '08:00')];
    expect(ids(pickQuickActions(s, [], at('10:00')))).toEqual(['p', 'w']);
    expect(ids(pickQuickActions(s, [], at('11:30')))).toEqual(['p', 'w']); // 둘 다 지남 → 가까운 2개
  });
  test('전부 완료하면 빈 목록', () => {
    const logs = sched.map((i) => log(i.id, '2026-12-31T01:00:00Z'));
    expect(pickQuickActions(sched, logs, at('11:00'))).toEqual([]);
  });
  test('공간 시간대 기준 오늘(날짜 경계)', () => {
    setSpaceTimeZone('America/Los_Angeles');
    const now = new Date('2026-12-31T02:00:00Z'); // LA 12-30 18:00
    const r = pickQuickActions([item('a', '09:00'), item('b', '20:00')], [], now);
    expect(r.map((p) => p.date)).toEqual(['2026-12-30', '2026-12-30']);
    expect(ids(r)).toEqual(['a', 'b']);
  });
});

describe('buildShortcutItems', () => {
  test('제목·부제와 문자열 params 4개만, 같은 입력은 같은 키', () => {
    const picks = pickQuickActions([item('a', '09:30')], [], at('08:00'));
    const items = buildShortcutItems(picks, { spaceId: 's1', userId: 'u1' }, { title: (x) => `완료 · ${x}`, subtitle: (x) => `${x} 일정` });
    expect(items).toEqual([{ id: 'done:a:2026-12-31', title: '완료 · Ta', subtitle: '09:30 일정', params: { itemId: 'a', date: '2026-12-31', spaceId: 's1', userId: 'u1' } }]);
    expect(shortcutItemsKey(items)).toBe(shortcutItemsKey(buildShortcutItems(picks, { spaceId: 's1', userId: 'u1' }, { title: (x) => `완료 · ${x}`, subtitle: (x) => `${x} 일정` })));
  });
});

function bridge(available = true): QuickActionsBridge & { setItems: jest.Mock; clear: jest.Mock } {
  return { available, setItems: jest.fn(async () => undefined), clear: jest.fn(async () => undefined), consumePending: jest.fn(async () => null), subscribe: jest.fn(() => () => undefined) } as never;
}
const labels = { title: (x: string) => `완료 · ${x}`, subtitle: (x: string) => `${x} 일정` };
const input = { schedule: [item('a', '09:30')], logs: [], spaceId: 's1', userId: 'u1' };

describe('quickActionsSync', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  test('500ms 디바운스로 한 번만 저장하고, 같은 내용이면 다시 저장하지 않는다', async () => {
    const b = bridge();
    const s = createQuickActionsSync({ bridge: b, now: () => at('08:00'), labels: () => labels });
    s.scheduleSave(input); s.scheduleSave(input);
    jest.advanceTimersByTime(QUICK_ACTIONS_DEBOUNCE_MS - 1);
    expect(b.setItems).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(b.setItems).toHaveBeenCalledTimes(1);
    s.scheduleSave(input);
    jest.advanceTimersByTime(QUICK_ACTIONS_DEBOUNCE_MS);
    expect(b.setItems).toHaveBeenCalledTimes(1);
  });
  test('flush 는 디바운스 없이 즉시', () => {
    const b = bridge();
    const s = createQuickActionsSync({ bridge: b, now: () => at('08:00'), labels: () => labels });
    s.flush(input);
    expect(b.setItems).toHaveBeenCalledTimes(1);
  });
  test('로그아웃(teardown): 예약 저장을 취소하고 바로가기를 지운다', async () => {
    const b = bridge();
    const s = createQuickActionsSync({ bridge: b, now: () => at('08:00'), labels: () => labels });
    s.scheduleSave(input);
    await s.teardown();
    jest.advanceTimersByTime(QUICK_ACTIONS_DEBOUNCE_MS * 2);
    expect(b.setItems).not.toHaveBeenCalled();
    expect(b.clear).toHaveBeenCalledTimes(1);
  });
  test('저장 중 teardown 되면 늦은 저장이 되살리지 못하게 다시 지운다', async () => {
    const b = bridge();
    let release: () => void = () => undefined;
    b.setItems.mockImplementationOnce(() => new Promise<void>((r) => { release = r; }));
    const s = createQuickActionsSync({ bridge: b, now: () => at('08:00'), labels: () => labels });
    s.flush(input);
    await s.teardown();
    release();
    await Promise.resolve(); await Promise.resolve();
    expect(b.clear).toHaveBeenCalledTimes(2);
  });
  test('teardown 뒤 같은 내용도 다시 저장된다(lastKey 초기화)', async () => {
    const b = bridge();
    const s = createQuickActionsSync({ bridge: b, now: () => at('08:00'), labels: () => labels });
    s.flush(input);
    await s.teardown();
    s.flush(input);
    expect(b.setItems).toHaveBeenCalledTimes(2);
  });
  test('네이티브 모듈 없음: 모든 호출이 no-op 이고 예외가 없다', async () => {
    const b = bridge(false);
    const s = createQuickActionsSync({ bridge: b, now: () => at('08:00'), labels: () => labels });
    s.scheduleSave(input); s.flush(input);
    await expect(s.teardown()).resolves.toBeUndefined();
    jest.advanceTimersByTime(2000);
    expect(b.setItems).not.toHaveBeenCalled();
    expect(b.clear).not.toHaveBeenCalled();
  });
});

describe('웹·Jest 스텁 브리지', () => {
  test('모듈이 없으면 available=false, 호출은 no-op', async () => {
    const { quickActionsBridge } = jest.requireActual('@/native/quickActions') as { quickActionsBridge: QuickActionsBridge };
    expect(quickActionsBridge.available).toBe(false);
    await expect(quickActionsBridge.consumePending()).resolves.toBeNull();
    expect(() => quickActionsBridge.subscribe(() => undefined)()).not.toThrow();
  });
});

describe('handleShortcut 선택 처리', () => {
  const params = { itemId: 'a', date: '2026-12-31', spaceId: 's1', userId: 'u1' };
  function deps(over: Partial<ShortcutDeps> & { cur?: { userId: string | null; spaceId: string | null; has: boolean } } = {}) {
    const results: ShortcutOutcome[] = [];
    const done = jest.fn(async () => ({ status: 'ok', title: 'Ta', logId: 'L1' }) as ShortcutOutcome as never);
    const openToday = jest.fn();
    const cur = over.cur ?? { userId: 'u1', spaceId: 's1', has: true };
    const d: ShortcutDeps = {
      client: () => ({}) as never,
      now: () => at('11:00'),
      waitForAuth: async () => 'authed',
      current: () => ({ userId: cur.userId, spaceId: cur.spaceId, hasItem: () => cur.has }),
      openToday,
      onResult: (o) => { results.push(o); },
      done: done as never,
      ...over,
    };
    return { d, done, results, openToday };
  }
  test('형식이 틀린 params 는 무시', async () => {
    expect(parseShortcutParams({ itemId: 'a' })).toBeNull();
    expect(parseShortcutParams({ ...params, date: '12/31' })).toBeNull();
    const t = deps();
    await expect(handleShortcut({ itemId: 'a' }, t.d)).resolves.toEqual({ status: 'ignored' });
    expect(t.done).not.toHaveBeenCalled();
  });
  test('정상: 오늘 탭으로 이동하고 quickDone 호출(혼자 완료) 후 결과 전달', async () => {
    const t = deps();
    const r = await handleShortcut(params, t.d);
    expect(r.status).toBe('ok');
    expect(t.openToday).toHaveBeenCalled();
    expect(t.done).toHaveBeenCalledWith(expect.anything(), 'a', '2026-12-31', expect.any(Date));
    expect(t.results).toHaveLength(1);
  });
  test('이미 완료됨은 그대로 전달', async () => {
    const t = deps();
    (t.done as jest.Mock).mockResolvedValueOnce({ status: 'already', title: 'Ta' });
    expect((await handleShortcut(params, t.d)).status).toBe('already');
  });
  test('오래된 항목(어제 날짜)은 저장하지 않고 stale', async () => {
    const t = deps();
    expect((await handleShortcut({ ...params, date: '2026-12-30' }, t.d)).status).toBe('stale');
    expect(t.done).not.toHaveBeenCalled();
  });
  test('다른 계정·다른 공간·목록에 없는 일정은 stale', async () => {
    for (const cur of [{ userId: 'u2', spaceId: 's1', has: true }, { userId: 'u1', spaceId: 's2', has: true }, { userId: 'u1', spaceId: 's1', has: false }, { userId: null, spaceId: 's1', has: true }]) {
      const t = deps({ cur });
      expect((await handleShortcut(params, t.d)).status).toBe('stale');
      expect(t.done).not.toHaveBeenCalled();
    }
  });
  test('로그아웃 상태면 대기 액션을 버리고 이동·저장하지 않는다', async () => {
    const t = deps({ waitForAuth: async () => 'signedOut' });
    expect((await handleShortcut(params, t.d)).status).toBe('signedOut');
    expect(t.openToday).not.toHaveBeenCalled();
    expect(t.done).not.toHaveBeenCalled();
  });
  test('인증 대기 시간 초과·quickDone 실패(open)는 실패 안내 상태이고 재시도하지 않는다', async () => {
    const a = deps({ waitForAuth: async () => 'timeout' });
    expect((await handleShortcut(params, a.d)).status).toBe('open');
    const b = deps();
    (b.done as jest.Mock).mockResolvedValueOnce({ status: 'open' });
    expect((await handleShortcut(params, b.d)).status).toBe('open');
    expect(b.done).toHaveBeenCalledTimes(1);
  });
  test('같은 이벤트가 두 번 와도 1회만 처리', async () => {
    const t = deps();
    const [x, y] = await Promise.all([handleShortcut(params, t.d), handleShortcut(params, t.d)]);
    expect([x.status, y.status].sort()).toEqual(['ignored', 'ok']);
    expect(t.done).toHaveBeenCalledTimes(1);
  });
});
