import AsyncStorage from '@react-native-async-storage/async-storage';
import fs from 'fs';
import path from 'path';
import { DEFAULT_ACTION_ID, DONE_TOGETHER_ACTION_ID, feedbackText, handleResponse, parseResponse, quickDone } from '@/lib/quickDone';
import { completedItemIds } from '@/domain/today';
import { planScheduleNotifications } from '../../supabase/functions/_shared/notifyLogic';

const mockInsertRow = jest.fn();
jest.mock('@/data/supabaseRepository', () => ({
  insertCheckinRow: (...a: unknown[]) => mockInsertRow(...a),
}));

const NOW = new Date('2026-12-07T19:30:00+09:00');

interface Opts { tz?: string; members?: string[]; session?: boolean; item?: unknown; logs?: unknown[]; hang?: boolean }
function mockClient(o: Opts = {}) {
  const item = 'item' in o ? o.item : { id: 'i1', space_id: 's1', title: '목욕', category: 'bath', is_active: true };
  return {
    auth: {
      getSession: () => (o.hang ? new Promise(() => undefined) : Promise.resolve({ data: { session: o.session === false ? null : { user: { id: 'u1' } } }, error: null })),
    },
    from: (t: string) => {
      const q: Record<string, unknown> = {};
      const chain = () => q;
      q.select = chain; q.eq = chain; q.gte = chain; q.lt = chain;
      q.maybeSingle = () => Promise.resolve({ data: t === 'care_spaces' ? { time_zone: o.tz ?? 'Asia/Seoul' } : item, error: null });
      q.then = (res: (v: unknown) => unknown) => res({
        data: t === 'checkin_logs' ? (o.logs ?? []) : t === 'space_members' ? (o.members ?? ['u1', 'u2']).map((user_id) => ({ user_id })) : [],
        error: null,
      });
      return q;
    },
  } as never;
}

beforeEach(() => {
  mockInsertRow.mockReset().mockResolvedValue({});
  void AsyncStorage.clear();
});

describe('quickDone', () => {
  it('ok: 나 혼자 완료로 insert', async () => {
    const r = await quickDone(mockClient(), 'i1', '2026-12-07', NOW);
    expect(r).toMatchObject({ status: 'ok', title: '목욕', together: false });
    expect(mockInsertRow).toHaveBeenCalledTimes(1);
    expect(mockInsertRow.mock.calls[0][1]).toBe('s1');
    expect(mockInsertRow.mock.calls[0][2]).toMatchObject({ schedule_item_id: 'i1', actor_user_id: 'u1', with_user_ids: [], note: null, category: 'bath', at: NOW });
  });
  it('already: 오늘 완료 기록이 있으면 insert 안 함', async () => {
    const r = await quickDone(mockClient({ logs: [{ id: 'l1', schedule_item_id: 'i1', checked_at: '2026-12-07T08:00:00+09:00' }] }), 'i1', '2026-12-07', NOW);
    expect(r.status).toBe('already');
    expect(mockInsertRow).not.toHaveBeenCalled();
  });
  it('gone: 없는 일정/비활성', async () => {
    expect((await quickDone(mockClient({ item: null }), 'i1', '2026-12-07', NOW)).status).toBe('gone');
    expect((await quickDone(mockClient({ item: { id: 'i1', space_id: 's1', title: 'x', category: 'bath', is_active: false } }), 'i1', '2026-12-07', NOW)).status).toBe('gone');
    expect(mockInsertRow).not.toHaveBeenCalled();
  });
  it('무세션·날짜 불일치·LocalMock → open', async () => {
    expect((await quickDone(mockClient({ session: false }), 'i1', '2026-12-07', NOW)).status).toBe('open');
    expect((await quickDone(mockClient(), 'i1', '2026-12-08', NOW)).status).toBe('open');
    expect((await quickDone(null, 'i1', '2026-12-07', NOW)).status).toBe('open');
    expect(mockInsertRow).not.toHaveBeenCalled();
  });
  it('타임아웃 → open', async () => {
    expect((await quickDone(mockClient({ hang: true }), 'i1', '2026-12-07', NOW, 20)).status).toBe('open');
  });
  it('insert 오류 → open', async () => {
    mockInsertRow.mockRejectedValue(new Error('x'));
    expect((await quickDone(mockClient(), 'i1', '2026-12-07', NOW)).status).toBe('open');
  });
});

describe('함께 완료', () => {
  const TOGETHER = { together: true };
  it('2인 공간: 상대와 함께 저장, 결과에 together·logId', async () => {
    mockInsertRow.mockResolvedValue({ id: 'log9' });
    const r = await quickDone(mockClient(), 'i1', '2026-12-07', NOW, 8000, TOGETHER);
    expect(r).toMatchObject({ status: 'ok', together: true, logId: 'log9' });
    expect(mockInsertRow.mock.calls[0][2]).toMatchObject({ actor_user_id: 'u1', with_user_ids: ['u2'] });
  });
  it('1인·3인 공간은 저장하지 않고 open (혼자 완료로 바꾸지 않는다)', async () => {
    expect((await quickDone(mockClient({ members: ['u1'] }), 'i1', '2026-12-07', NOW, 8000, TOGETHER)).status).toBe('open');
    expect((await quickDone(mockClient({ members: ['u1', 'u2', 'u3'] }), 'i1', '2026-12-07', NOW, 8000, TOGETHER)).status).toBe('open');
    expect(mockInsertRow).not.toHaveBeenCalled();
  });
  it('이미 완료면 already, 기존 기록은 건드리지 않는다', async () => {
    const r = await quickDone(mockClient({ logs: [{ id: 'l1', schedule_item_id: 'i1', checked_at: '2026-12-07T08:00:00+09:00' }] }), 'i1', '2026-12-07', NOW, 8000, TOGETHER);
    expect(r.status).toBe('already');
    expect(mockInsertRow).not.toHaveBeenCalled();
  });
  it('완료와 함께 완료를 동시에 눌러도 1건', async () => {
    const deps = { client: mockClient(), now: () => NOW, onResult: jest.fn(), onOpen: jest.fn() };
    const mk = (action: string, id: string) => ({
      actionIdentifier: action,
      notification: { request: { identifier: id, content: { data: { type: 'schedule', itemId: 'i1', occurrenceDate: '2026-12-07' } } } },
    });
    await Promise.all([handleResponse(mk('done', 'a'), deps), handleResponse(mk(DONE_TOGETHER_ACTION_ID, 'b'), deps)]);
    expect(mockInsertRow).toHaveBeenCalledTimes(1);
  });
  it('함께 액션은 together 로 저장, 피드백 문구', async () => {
    mockInsertRow.mockResolvedValue({ id: 'x' });
    const deps = { client: mockClient(), now: () => NOW, onResult: jest.fn(), onOpen: jest.fn() };
    const res = await handleResponse({
      actionIdentifier: DONE_TOGETHER_ACTION_ID,
      notification: { request: { identifier: 'n7', content: { data: { type: 'schedule', itemId: 'i1', occurrenceDate: '2026-12-07' } } } },
    }, deps);
    expect(res?.together).toBe(true);
    expect(feedbackText(res!)).toContain('함께');
  });
  it('비서울 시간대: 공간 시간대 기준 오늘 판정', async () => {
    // 2026-12-07 19:30 KST = 2026-12-07 02:30 LA
    const la = await quickDone(mockClient({ tz: 'America/Los_Angeles' }), 'i1', '2026-12-07', NOW);
    expect(la.status).toBe('ok');
    // 같은 순간 서울 날짜 키(12-07)는 LA 에서는 오늘이 아니다 → 앱에서 처리
    const la8 = await quickDone(mockClient({ tz: 'America/Los_Angeles' }), 'i1', '2026-12-08', NOW);
    expect(la8.status).toBe('open');
    // LA 어제 저녁 완료 기록(서울 날짜로는 12-07)은 LA 오늘 완료가 아니다
    const r = await quickDone(mockClient({ tz: 'America/Los_Angeles', logs: [{ id: 'l', schedule_item_id: 'i1', checked_at: '2026-12-06T12:00:00Z' }] }), 'i1', '2026-12-07', NOW);
    expect(r.status).toBe('ok');
  });
});

describe('응답 처리', () => {
  const resp = (action: string, over: Record<string, unknown> = {}) => ({
    actionIdentifier: action,
    notification: { request: { identifier: 'n1', content: { data: { type: 'schedule', itemId: 'i1', occurrenceDate: '2026-12-07' } }, ...over } },
  });
  const mkDeps = () => ({ client: mockClient(), now: () => NOW, onResult: jest.fn(), onOpen: jest.fn() });

  it('같은 응답 2회 → insert 1회', async () => {
    const deps = mkDeps();
    await handleResponse(resp('done'), deps);
    await handleResponse(resp('done'), deps);
    expect(mockInsertRow).toHaveBeenCalledTimes(1);
    expect(deps.onResult).toHaveBeenCalledTimes(1);
  });
  it('동시 2회도 single-flight', async () => {
    const deps = mkDeps();
    await Promise.all([handleResponse(resp('done'), deps), handleResponse(resp('done'), deps)]);
    expect(mockInsertRow).toHaveBeenCalledTimes(1);
  });
  it('기본 탭 → onOpen, insert 없음', async () => {
    const deps = mkDeps();
    await handleResponse(resp(DEFAULT_ACTION_ID), deps);
    expect(deps.onOpen).toHaveBeenCalledTimes(1);
    expect(mockInsertRow).not.toHaveBeenCalled();
  });
  it('trigger.payload 폴백, type 불일치·itemId 없음은 무시', () => {
    const fb = { actionIdentifier: 'done', notification: { request: { identifier: 'n2', content: { data: {} }, trigger: { payload: { type: 'schedule', itemId: 'i9' } } } } };
    expect(parseResponse(fb)?.itemId).toBe('i9');
    expect(parseResponse(resp('done', { content: { data: { type: 'checkin', itemId: 'i1' } } }))).toBeNull();
    expect(parseResponse(resp('done', { content: { data: { type: 'schedule' } } }))).toBeNull();
  });
  it('피드백 문구', () => {
    expect(feedbackText({ status: 'ok', title: '목욕' })).toBe("'목욕' 완료했어요");
    expect(feedbackText({ status: 'already' })).toBe('이미 완료된 일정이에요');
    expect(feedbackText({ status: 'gone' })).toBe('지금은 없는 일정이에요');
    expect(feedbackText({ status: 'open' })).toContain('앱에서 확인');
  });
});

describe('기타', () => {
  it('completedItemIds 는 같은 KST 날짜만', () => {
    const logs = [
      { schedule_item_id: 'a', checked_at: '2026-12-07T01:00:00+09:00' },
      { schedule_item_id: 'b', checked_at: '2026-12-06T23:00:00+09:00' },
      { schedule_item_id: null, checked_at: '2026-12-07T01:00:00+09:00' },
    ] as never[];
    expect([...completedItemIds(logs, '2026-12-07')]).toEqual(['a']);
  });
  it('웹 스텁은 expo-notifications 를 import 하지 않는다', () => {
    const src = fs.readFileSync(path.join(__dirname, '../native/notificationResponse.ts'), 'utf8');
    expect(src.replace(/\/\/.*$/gm, '')).not.toContain('expo-notifications');
  });
  it('일정 푸시에만 categoryId·occurrenceDate', () => {
    const plan = planScheduleNotifications({
      now: NOW,
      items: [{ id: 'i1', space_id: 's1', title: '목욕', schedule_type: 'recurring', scheduled_time: '19:30', scheduled_date: null, recurrence_days: [1], is_active: true }],
      members: [{ space_id: 's1', user_id: 'dad', display_name: '아빠' }],
      prefs: [], tokens: [{ user_id: 'dad', token: 'T' }],
    });
    expect(plan.messages[0].categoryId).toBe('schedule_done');
    expect(plan.messages[0].data).toMatchObject({ type: 'schedule', itemId: 'i1', occurrenceDate: '2026-12-07' });
  });
});
