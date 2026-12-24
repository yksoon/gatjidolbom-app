import { createWidgetSync, WIDGET_SAVE_DEBOUNCE_MS, WIDGET_TOKEN_REREGISTER_MS } from '@/lib/widgetSync';
import type { WidgetBridge } from '@/native/widgetBridge';

const TOKEN = 'f'.repeat(64);
function setup(over: { registeredAt?: number | null; hasToken?: boolean; rpcError?: boolean } = {}) {
  let token = over.hasToken === false ? null : { hash: 'h'.repeat(64), registeredAt: over.registeredAt ?? null };
  const calls: string[] = [];
  const bridge: WidgetBridge = {
    available: true,
    configure: jest.fn(async () => { calls.push('configure'); }),
    saveSnapshot: jest.fn(async () => { calls.push('save'); }),
    storeToken: jest.fn(async () => { calls.push('store'); token = { hash: 'h'.repeat(64), registeredAt: null }; }),
    getTokenInfo: jest.fn(async () => token),
    markTokenRegistered: jest.fn(async (at: number) => { calls.push('mark'); if (token) token = { ...token, registeredAt: at }; }),
    lastCompletionAt: jest.fn(async () => null),
    clearAll: jest.fn(async () => { calls.push('clear'); token = null; }),
    reload: jest.fn(async () => { calls.push('reload'); }),
  };
  const rpc = jest.fn(async (name: string) => { calls.push(`rpc:${name}`); return { error: over.rpcError ? { message: 'x' } : null }; });
  let now = 1_000_000_000_000;
  const sync = createWidgetSync({ bridge, client: () => ({ rpc }) as never, platform: () => 'ios', randomToken: () => TOKEN, now: () => now });
  return { sync, bridge, rpc, calls, advance: (ms: number) => { now += ms; } };
}
const input = { schedule: [], logs: [], meName: '엄마', lang: 'ko' };

describe('widgetSync', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('토큰이 없으면 발급·해시만 등록하고 원문은 서버로 보내지 않는다', async () => {
    const t = setup({ hasToken: false });
    await t.sync.ensureToken();
    expect(t.bridge.storeToken).toHaveBeenCalledWith(TOKEN);
    expect(t.rpc).toHaveBeenCalledWith('register_widget_token', { p_hash: 'h'.repeat(64), p_platform: 'ios' });
    expect(JSON.stringify(t.rpc.mock.calls)).not.toContain(TOKEN);
    expect(t.bridge.markTokenRegistered).toHaveBeenCalled();
  });
  test('7일 안에는 재등록하지 않고, 지나면 재등록', async () => {
    const t = setup({ registeredAt: 1_000_000_000_000 - 1000 });
    await t.sync.ensureToken();
    expect(t.rpc).not.toHaveBeenCalled();
    t.advance(WIDGET_TOKEN_REREGISTER_MS);
    await t.sync.ensureToken();
    expect(t.rpc).toHaveBeenCalledTimes(1);
  });
  test('등록 실패는 조용히 넘어가고 등록 시각을 표시하지 않는다', async () => {
    const t = setup({ hasToken: false, rpcError: true });
    await expect(t.sync.ensureToken()).resolves.toBeUndefined();
    expect(t.bridge.markTokenRegistered).not.toHaveBeenCalled();
  });
  test('등록 도중 로그아웃하면 방금 만든 토큰을 되살리지 않는다', async () => {
    const t = setup({ hasToken: false });
    t.rpc.mockImplementationOnce(async () => { await t.sync.teardown({ revoke: false }); return { error: null }; });
    await t.sync.ensureToken();
    expect(t.bridge.markTokenRegistered).not.toHaveBeenCalled();
    expect(t.calls[t.calls.length - 1]).toBe('clear');
  });
  test('스냅샷은 500ms 디바운스 후 한 번만 저장, 같은 내용은 생략', async () => {
    const t = setup();
    t.sync.scheduleSave(input, new Date());
    t.sync.scheduleSave(input, new Date());
    jest.advanceTimersByTime(WIDGET_SAVE_DEBOUNCE_MS - 1);
    expect(t.bridge.saveSnapshot).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(t.bridge.saveSnapshot).toHaveBeenCalledTimes(1);
    t.sync.scheduleSave(input, new Date(Date.now() + 5000));
    jest.advanceTimersByTime(WIDGET_SAVE_DEBOUNCE_MS);
    expect(t.bridge.saveSnapshot).toHaveBeenCalledTimes(1);
  });
  test('teardown: 예약된 저장 취소, 로컬 삭제가 서버 폐기보다 먼저', async () => {
    const t = setup({ registeredAt: 1 });
    t.sync.scheduleSave(input, new Date());
    await t.sync.teardown({ revoke: true });
    jest.advanceTimersByTime(WIDGET_SAVE_DEBOUNCE_MS * 2);
    expect(t.bridge.saveSnapshot).not.toHaveBeenCalled();
    expect(t.calls.indexOf('clear')).toBeGreaterThanOrEqual(0);
    expect(t.calls.indexOf('clear')).toBeLessThan(t.calls.indexOf('rpc:revoke_widget_token'));
    expect(t.rpc).toHaveBeenCalledWith('revoke_widget_token', { p_hash: 'h'.repeat(64) });
  });
  test('세션이 없으면(revoke:false) 서버 호출 없이 로컬만 지운다', async () => {
    const t = setup({ registeredAt: 1 });
    await t.sync.teardown({ revoke: false });
    expect(t.rpc).not.toHaveBeenCalled();
    expect(t.bridge.clearAll).toHaveBeenCalled();
  });
  test('teardown 뒤에 늦게 도착한 저장 예약은 무시된다(세대 번호)', async () => {
    const t = setup();
    t.sync.scheduleSave(input, new Date());
    await t.sync.teardown({ revoke: false });
    expect(t.sync.generation()).toBe(1);
    jest.advanceTimersByTime(WIDGET_SAVE_DEBOUNCE_MS);
    expect(t.bridge.saveSnapshot).not.toHaveBeenCalled();
  });
  test('위젯 완료가 loadedAt 보다 최신이면 resync 필요', async () => {
    const t = setup();
    (t.bridge.lastCompletionAt as jest.Mock).mockResolvedValue(2000);
    await expect(t.sync.widgetCompletedAfter(1000)).resolves.toBe(true);
    await expect(t.sync.widgetCompletedAfter(3000)).resolves.toBe(false);
  });
});
