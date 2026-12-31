import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LocalMockRepository, type KeyValueStore } from '@/data/localMock';
import { useApp, groupDayRanges } from '@/store/useApp';
import { useToday } from '@/store/useToday';
import { useBadgePref } from '@/store/useBadgePref';
import { setRepositoryForTest, getRepository } from '@/data';
import { addDaysKey, dateKey, makeKst } from '@/domain/kst';
import { dayRecordItems } from '@/hooks/useDayRecords';
import { todayTabBadge } from '@/hooks/useTodayTabBadge';
import RecordsScreen from '@/app/(tabs)/records';

jest.mock('@/native/haptics', () => ({ refreshHaptic: jest.fn(), completeHaptic: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

function memStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}

let loadLogsSpy: jest.SpyInstance;
const today = () => dateKey(new Date());

beforeEach(async () => {
  useApp.getState().reset();
  const repo = new LocalMockRepository(memStore());
  setRepositoryForTest(repo);
  loadLogsSpy = jest.spyOn(repo, 'loadLogs');
  useToday.setState({ todayKey: today() });
  await act(async () => { await useApp.getState().init(); });
});

describe('지연 로딩 (ensureLogDays)', () => {
  it('첫 load 는 오늘 기록만 담고 logDays[오늘]=ready', () => {
    const s = useApp.getState();
    expect(s.logDays[today()]).toBe('ready');
    expect(Object.keys(s.logDays)).toEqual([today()]);
    expect((s.logs ?? []).every((l) => dateKey(new Date(l.checked_at)) === today())).toBe(true);
    expect(loadLogsSpy).not.toHaveBeenCalled();
  });
  it('연속 날짜는 한 번의 범위 조회로 묶고, 재방문은 재조회하지 않는다', async () => {
    const y = addDaysKey(today(), -1);
    const y2 = addDaysKey(today(), -2);
    await act(async () => { await useApp.getState().ensureLogDays([y, y2]); });
    expect(loadLogsSpy).toHaveBeenCalledTimes(1);
    expect(loadLogsSpy).toHaveBeenCalledWith(y2, today());
    expect(useApp.getState().logDays[y]).toBe('ready');
    expect((useApp.getState().logs ?? []).some((l) => dateKey(new Date(l.checked_at)) === y)).toBe(true);
    await act(async () => { await useApp.getState().ensureLogDays([y, y2]); });
    expect(loadLogsSpy).toHaveBeenCalledTimes(1);
  });
  it('실패한 날짜는 error 로 표시하고 다시 요청하면 재조회', async () => {
    const y = addDaysKey(today(), -3);
    loadLogsSpy.mockRejectedValueOnce(new Error('boom'));
    await act(async () => { await useApp.getState().ensureLogDays([y]); });
    expect(useApp.getState().logDays[y]).toBe('error');
    await act(async () => { await useApp.getState().ensureLogDays([y]); });
    expect(useApp.getState().logDays[y]).toBe('ready');
  });
  it('새로고침은 오늘과 보고 있는 날짜만 다시 조회하고 나머지 캐시는 버린다', async () => {
    const a = addDaysKey(today(), -1);
    const b = addDaysKey(today(), -5);
    await act(async () => { await useApp.getState().ensureLogDays([b]); });
    await act(async () => { await useApp.getState().ensureLogDays([a]); }); // watch = [a]
    await act(async () => { await useApp.getState().resync(); });
    const d = useApp.getState().logDays;
    expect(d[today()]).toBe('ready');
    expect(d[a]).toBe('ready');
    expect(d[b]).toBeUndefined();
    expect((useApp.getState().logs ?? []).some((l) => dateKey(new Date(l.checked_at)) === b)).toBe(false);
  });
  it('reset 은 logDays 를 비운다', () => {
    useApp.getState().reset();
    expect(useApp.getState().logDays).toEqual({});
  });
  it('groupDayRanges: 연속 구간만 묶는다', () => {
    expect(groupDayRanges(['2026-12-03', '2026-12-01', '2026-12-02', '2026-12-10']).map((g) => [g.from, g.toExcl])).toEqual([['2026-12-01', '2026-12-04'], ['2026-12-10', '2026-12-11']]);
  });
  it('Repository.loadLogs 는 [from, toExcl) 범위만 돌려준다', async () => {
    const y = addDaysKey(today(), -1);
    const rows = await getRepository().loadLogs(y, today());
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((l) => dateKey(new Date(l.checked_at)) === y)).toBe(true);
    expect(rows.map((l) => l.checked_at)).toEqual([...rows.map((l) => l.checked_at)].sort());
  });
});

describe('공간 시간대 자정 경계', () => {
  it('loadLogs 범위는 공간 시간대 자정 기준이다 (LA: KST 와 다른 날짜 경계)', async () => {
    const repo = new LocalMockRepository(memStore(), () => new Date('2026-12-10T12:00:00Z'));
    await repo.load();
    await repo.updateSpaceTimeZone('America/Los_Angeles');
    await repo.addCheckin({ schedule_item_id: null, actor_user_id: 'user-mom', category: 'other', note: 'LA 23:30', at: makeKst(2026, 12, 10, 16, 30) });
    // LA 2026-12-09 23:30 == UTC 12-10 07:30
    const logs = await repo.loadLogs('2026-12-09', '2026-12-10');
    expect(logs.some((l) => l.note === 'LA 23:30')).toBe(true);
    expect((await repo.loadLogs('2026-12-10', '2026-12-11')).some((l) => l.note === 'LA 23:30')).toBe(false);
  });
});

describe('dayRecordItems', () => {
  it('해당 날 기록을 시간 오름차순으로, 삭제된 일정은 note·카테고리 라벨로 제목', () => {
    const k = today();
    const mk = (id: string, h: number, note: string | null, itemId: string | null) => ({
      id, space_id: 's', schedule_item_id: itemId, actor_user_id: 'u', with_user_ids: [], category: 'feeding' as const, time_slot: 'weekday_day' as const,
      checked_at: makeKst(...(k.split('-').map(Number) as [number, number, number]), h).toISOString(), note, reaction: null,
    });
    const items = dayRecordItems([mk('b', 10, '빠른 메모', null), mk('a', 8, null, null), mk('o', 9, null, 'x')], [], k);
    expect(items.map((i) => i.log.id)).toEqual(['a', 'o', 'b']);
    expect(items[0].title).toBe('수유·식사');
    expect(items[2].title).toBe('빠른 메모');
  });
});

describe('돌봄 기록 화면', () => {
  it('오늘: 요약은 합계만, 날짜 이동·시작일/오늘 경계', async () => {
    const k = today();
    await act(async () => {
      await useApp.getState().quickLog('diaper');
    });
    await render(<RecordsScreen />);
    await waitFor(() => expect(screen.getByTestId('records-summary')).toBeTruthy());
    expect(screen.getByTestId('records-summary').props.children).toMatch(/함께 \d+개 해냈어요/);
    expect(screen.queryByText(/%|순위|가중치|기여/)).toBeNull();
    expect(screen.getByTestId('records-next').props.accessibilityState.disabled).toBe(true); // 오늘 이후 이동 불가
    expect(screen.queryByTestId('records-to-today')).toBeNull();
    await act(async () => { await fireEvent.press(screen.getByTestId('records-prev')); });
    await waitFor(() => expect(screen.getByTestId('records-to-today')).toBeTruthy());
    expect(loadLogsSpy).toHaveBeenCalled();
    await act(async () => { await fireEvent.press(screen.getByTestId('records-to-today')); });
    await waitFor(() => expect(screen.queryByTestId('records-to-today')).toBeNull());
    expect(k).toBe(today());
  });
  it('무료는 오늘 포함 30일까지만: 시작일에서 이전 버튼 비활성 + 안내 1줄', async () => {
    await render(<RecordsScreen />);
    for (let i = 0; i < 29; i++) {
      await act(async () => { await fireEvent.press(screen.getByTestId('records-prev')); });
    }
    expect(screen.getByTestId('records-prev').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('records-limit')).toBeTruthy();
    expect(screen.getByTestId('records-prev').props.accessibilityLabel).toMatch(/30일/);
  });
  it('빈 날은 안내 문구, 로드 실패는 재시도 버튼', async () => {
    await act(async () => { await useApp.getState().ensureLogDays([today()]); });
    useApp.setState({ logs: [] });
    await render(<RecordsScreen />);
    expect(screen.getByTestId('records-empty').props.children).toBe('아직 완료한 일정이 없어요');
    loadLogsSpy.mockRejectedValue(new Error('x')); // 어제는 프리페치됨, 그제부터 실패
    await act(async () => { await fireEvent.press(screen.getByTestId('records-prev')); });
    await act(async () => { await fireEvent.press(screen.getByTestId('records-prev')); });
    await waitFor(() => expect(screen.getByTestId('records-error')).toBeTruthy());
    loadLogsSpy.mockRestore();
    await act(async () => { await fireEvent.press(screen.getByTestId('records-retry')); });
    await waitFor(() => expect(screen.queryByTestId('records-error')).toBeNull());
  });
});

describe('오늘 탭 뱃지', () => {
  const sched = (id: string, time: string) => ({ id, space_id: 's', title: id, category: 'feeding' as const, schedule_type: 'recurring' as const, scheduled_time: time, scheduled_date: null, recurrence_days: [0, 1, 2, 3, 4, 5, 6], is_active: true, created_at: '' });
  const base = { schedule: [sched('a', '07:00'), sched('b', '08:00'), sched('c', '20:00')], logs: [], todayKey: '2026-12-21', nowHHmm: '09:00', todayReady: true, enabled: true };
  it('시작 시각이 지난 미완료 수(앱 아이콘 뱃지와 동일 기준)', () => {
    expect(todayTabBadge(base)).toBe(2);
  });
  it('오늘 기록이 ready 가 아니면 숨김, 설정 OFF 면 숨김, 0이면 숨김', () => {
    expect(todayTabBadge({ ...base, todayReady: false })).toBeUndefined();
    expect(todayTabBadge({ ...base, enabled: false })).toBeUndefined();
    expect(todayTabBadge({ ...base, nowHHmm: '06:00' })).toBeUndefined();
  });
  it('뱃지 설정 토글 상태를 스토어가 보관한다', async () => {
    await act(async () => { await useBadgePref.getState().setEnabled(false); });
    expect(useBadgePref.getState().enabled).toBe(false);
    await act(async () => { await useBadgePref.getState().setEnabled(true); });
  });
});

describe('달력 점 (ensureMonthMarks)', () => {
  const month = () => today().slice(0, 7);
  it('그 달 범위를 1회만 조회하고 캐시, 미래·시작일 이전은 잘라낸다', async () => {
    const repo = getRepository();
    const spy = jest.spyOn(repo, 'loadLogDates');
    await act(async () => { await useApp.getState().ensureMonthMarks(month()); });
    expect(spy).toHaveBeenCalledTimes(1);
    const [from, toExcl] = spy.mock.calls[0];
    expect(toExcl).toBe(addDaysKey(today(), 1));
    expect(from >= `${month()}-01`).toBe(true);
    expect(useApp.getState().markedMonths[month()]).toBeInstanceOf(Set);
    await act(async () => { await useApp.getState().ensureMonthMarks(month()); });
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it('Realtime INSERT 는 캐시된 달에 점을 추가하고, 새로고침은 캐시를 비운다', async () => {
    await act(async () => { await useApp.getState().ensureMonthMarks(month()); });
    const day = addDaysKey(today(), 0);
    const marks = () => useApp.getState().markedMonths[month()] as Set<string>;
    await act(async () => {
      useApp.getState().applyRealtime({ table: 'checkin_logs', eventType: 'INSERT', old: null, new: { id: 'rt1', space_id: 's', schedule_item_id: null, actor_user_id: 'u', category: 'other', checked_at: new Date().toISOString(), with_user_ids: [] } });
    });
    expect(marks().has(day)).toBe(true);
    await act(async () => { await useApp.getState().resync(); });
    expect(useApp.getState().markedMonths).toEqual({});
  });
  it('돌봄 기록 화면: 날짜를 누르면 달력이 펼쳐지고 날짜를 고르면 접힌다', async () => {
    await render(<RecordsScreen />);
    expect(screen.queryByTestId('month-title')).toBeNull();
    await fireEvent.press(screen.getByTestId('records-date-toggle'));
    expect(screen.getByTestId('month-title')).toBeTruthy();
    expect(screen.getByTestId(`month-day-${addDaysKey(today(), 1).slice(0, 7) === month() ? addDaysKey(today(), 1) : today()}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`month-day-${today()}`));
    expect(screen.queryByTestId('month-title')).toBeNull();
  });
});

describe('돌봄 기록 메모 표시', () => {
  const { RecordRow, recordMemo } = jest.requireActual('@/components/RecordRow') as typeof import('@/components/RecordRow');
  const log = (over: Record<string, unknown>) => ({
    id: 'L1', space_id: 's', schedule_item_id: 'i1', actor_user_id: 'u', with_user_ids: [], category: 'bath' as const, time_slot: 'weekday_day' as const,
    checked_at: new Date().toISOString(), note: null, reaction: null, ...over,
  }) as never;
  const renderRow = (l: never, title: string) => render(<RecordRow log={l} title={title} members={[]} currentUserId="u" onReact={() => undefined} />);

  it('일정을 완료하며 적은 메모는 제목 아래에 보이고 접근성 라벨에도 붙는다', async () => {
    await renderRow(log({ note: '목욕 후 로션' }), '목욕');
    expect(screen.getByTestId('record-note-L1')).toHaveTextContent('목욕 후 로션');
    expect(screen.getByTestId('record-L1').props.accessibilityLabel).toContain('목욕 후 로션');
  });
  it('메모 없음 · 빠른 기록(일정 없음) · 삭제된 일정(note=제목)은 메모 줄을 그리지 않는다', async () => {
    expect(recordMemo(log({ note: null }), '목욕')).toBeNull();
    expect(recordMemo(log({ note: '  ' }), '목욕')).toBeNull();
    expect(recordMemo(log({ schedule_item_id: null, note: '기저귀' }), '기저귀')).toBeNull();
    expect(recordMemo(log({ note: '지운 일정' }), '지운 일정')).toBeNull();
    await renderRow(log({ note: null }), '목욕');
    expect(screen.queryByTestId('record-note-L1')).toBeNull();
  });
});
