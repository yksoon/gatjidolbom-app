import {
  chunk, deadTokens, eulReul, hhmm, iGa, isExpoPushToken, kstMinute, logKeyString, matchOccurrence, normalizeLead,
  planCheckinNotifications, planScheduleNotifications, scheduleBody, secretsEqual,
  type NotifyMember, type NotifyPrefs, type NotifyScheduleItem, type PushToken,
} from '../../supabase/functions/_shared/notifyLogic';

// 2026-12-07(월) 19:30 KST == 10:30 UTC
const at = (hh: number, mm: number, day = '2026-12-07') => new Date(`${day}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+09:00`);

const rec = (over: Partial<NotifyScheduleItem> = {}): NotifyScheduleItem => ({
  id: 'i1', space_id: 's1', title: '목욕', schedule_type: 'recurring', scheduled_time: '19:30:00', scheduled_date: null,
  recurrence_days: [1, 3], is_active: true, ...over,
});
const members: NotifyMember[] = [
  { space_id: 's1', user_id: 'dad', display_name: '아빠' },
  { space_id: 's1', user_id: 'mom', display_name: '엄마' },
  { space_id: 's2', user_id: 'other', display_name: '타인' },
];
const tokens: PushToken[] = [
  { user_id: 'dad', token: 'ExponentPushToken[dad]' },
  { user_id: 'mom', token: 'ExponentPushToken[mom1]' },
  { user_id: 'mom', token: 'ExponentPushToken[mom2]' },
  { user_id: 'other', token: 'ExponentPushToken[other]' },
];
const pref = (user_id: string, o: Partial<NotifyPrefs> = {}): NotifyPrefs => ({ user_id, schedule_enabled: true, schedule_lead_minutes: 0, checkin_enabled: true, ...o });

describe('시각 매칭 (Asia/Seoul)', () => {
  it('UTC 가 아닌 KST 로 계산하고 분 단위로 내림한다', () => {
    expect(kstMinute(new Date('2026-12-07T10:30:45Z'))).toEqual({ dateKey: '2026-12-07', hhmm: '19:30', dow: 1 });
    // UTC 로는 6일 15:10 이지만 KST 는 7일 00:10(월)
    expect(kstMinute(new Date('2026-12-06T15:10:00Z'))).toEqual({ dateKey: '2026-12-07', hhmm: '00:10', dow: 1 });
  });
  it('Postgres time(HH:mm:ss)·HH:mm 모두 허용, 이상한 값은 null', () => {
    expect(hhmm('19:30:00')).toBe('19:30');
    expect(hhmm('7:05')).toBe('07:05');
    expect(hhmm('25:00')).toBeNull();
    expect(hhmm(null)).toBeNull();
  });
  it('반복 일정: 요일이 맞고 정시에만 일치', () => {
    expect(matchOccurrence(rec(), at(19, 30), 0)).toBe('2026-12-07');
    expect(matchOccurrence(rec(), at(19, 29), 0)).toBeNull();
    expect(matchOccurrence(rec(), at(19, 30, '2026-12-08'), 0)).toBeNull(); // 화요일
    expect(matchOccurrence(rec({ is_active: false }), at(19, 30), 0)).toBeNull();
  });
  it('10분 전: 19:20 에 일치하고 발생일은 일정 당일', () => {
    expect(matchOccurrence(rec(), at(19, 20), 10)).toBe('2026-12-07');
    expect(matchOccurrence(rec(), at(19, 30), 10)).toBeNull();
  });
  it('자정 경계: 00:05 일정의 10분 전 알림은 전날 23:55 에 가며 요일은 다음 날 기준', () => {
    const item = rec({ scheduled_time: '00:05', recurrence_days: [1] }); // 월요일 00:05
    expect(matchOccurrence(item, at(23, 55, '2026-12-06'), 10)).toBe('2026-12-07');
    expect(matchOccurrence(item, at(23, 55, '2026-12-07'), 10)).toBeNull(); // 화요일 00:05 는 대상 아님
  });
  it('one_off 일정: 날짜가 같을 때만', () => {
    const one = rec({ schedule_type: 'one_off', scheduled_date: '2026-12-07', recurrence_days: null });
    expect(matchOccurrence(one, at(19, 30), 0)).toBe('2026-12-07');
    expect(matchOccurrence(one, at(19, 30, '2026-12-14'), 0)).toBeNull();
    expect(matchOccurrence(one, at(19, 20), 10)).toBe('2026-12-07');
  });
  it('lead 정규화: 0|10 외에는 0', () => {
    expect(normalizeLead(10)).toBe(10);
    expect(normalizeLead(5)).toBe(0);
    expect(normalizeLead(undefined)).toBe(0);
  });
});

describe('일정 알림 대상 계산', () => {
  it('설정이 없으면 기본(정시)으로 같은 공간 멤버 전원(기기별 토큰)에게, 다른 공간은 제외', () => {
    const plan = planScheduleNotifications({ now: at(19, 30), items: [rec()], members, prefs: [], tokens });
    expect(plan.logs.map((l) => l.key.user_id).sort()).toEqual(['dad', 'mom']);
    expect(plan.messages.map((m) => m.to).sort()).toEqual(['ExponentPushToken[dad]', 'ExponentPushToken[mom1]', 'ExponentPushToken[mom2]']);
    expect(plan.messages[0].body).toBe("'목욕' 시간이에요");
    expect(plan.logs[0].key.kind).toBe('schedule_on_time');
    expect(plan.messages.every((m) => m.categoryId === 'schedule_done')).toBe(true);
    expect(plan.messages[0].data).toEqual({ type: 'schedule', itemId: 'i1', occurrenceDate: '2026-12-07' });
  });
  it('사용자별 lead: 엄마만 10분 전이면 19:20 에는 엄마만, 19:30 에는 아빠만', () => {
    const prefs = [pref('mom', { schedule_lead_minutes: 10 })];
    const early = planScheduleNotifications({ now: at(19, 20), items: [rec()], members, prefs, tokens });
    expect(early.logs.map((l) => l.key.user_id)).toEqual(['mom']);
    expect(early.messages[0].body).toBe("'목욕' 10분 전이에요");
    expect(early.logs[0].key.kind).toBe('schedule_lead');
    const onTime = planScheduleNotifications({ now: at(19, 30), items: [rec()], members, prefs, tokens });
    expect(onTime.logs.map((l) => l.key.user_id)).toEqual(['dad']);
  });
  it('일정 알림을 끈 사용자·토큰 없는 사용자는 제외', () => {
    const plan = planScheduleNotifications({ now: at(19, 30), items: [rec()], members, prefs: [pref('mom', { schedule_enabled: false })], tokens: tokens.filter((t) => t.user_id !== 'dad') });
    expect(plan.logs).toHaveLength(0);
  });
  it('이미 보낸 기록(log)은 다시 보내지 않는다', () => {
    const first = planScheduleNotifications({ now: at(19, 30), items: [rec()], members, prefs: [], tokens });
    const sent = new Set(first.logs.map((l) => logKeyString(l.key)));
    const again = planScheduleNotifications({ now: at(19, 30), items: [rec()], members, prefs: [], tokens, alreadySent: sent });
    expect(again.logs).toHaveLength(0);
  });
  it('체크인 알림만 끈 사용자도 일정 알림은 받는다', () => {
    const plan = planScheduleNotifications({ now: at(19, 30), items: [rec()], members, prefs: [pref('dad', { checkin_enabled: false })], tokens });
    expect(plan.logs.map((l) => l.key.user_id).sort()).toEqual(['dad', 'mom']);
  });
});

describe('체크인 알림 대상·문구', () => {
  const base = { spaceId: 's1', actorUserId: 'dad', actorName: '아빠', taskTitle: '목욕', members, tokens, checkinId: 'c1' };
  it("체크인한 본인은 제외하고 상대방에게만: \"아빠가 '목욕'을 완료했어요\"", () => {
    const msgs = planCheckinNotifications({ ...base, prefs: [] });
    expect(msgs.map((m) => m.to).sort()).toEqual(['ExponentPushToken[mom1]', 'ExponentPushToken[mom2]']);
    expect(msgs[0].body).toBe("아빠가 '목욕'을 완료했어요");
    expect(msgs[0].data).toEqual({ type: 'checkin', checkinId: 'c1' });
    expect(msgs.every((m) => m.categoryId === undefined)).toBe(true);
  });
  it('함께 기록: 포함된 사람과 그 외 사람에게 다른 문구, 기록자 제외', () => {
    const ms = [...members, { space_id: 's1', user_id: 'aunt', display_name: '이모' }];
    const tk = [...tokens, { user_id: 'aunt', token: 'ExponentPushToken[aunt1]' }];
    const msgs = planCheckinNotifications({ ...base, members: ms, tokens: tk, prefs: [], withUserIds: ['mom'], withNames: ['엄마'] });
    expect(msgs.filter((m) => m.to.includes('mom')).every((m) => m.body === "아빠가 '목욕'을 함께 완료로 기록했어요")).toBe(true);
    expect(msgs.find((m) => m.to === 'ExponentPushToken[aunt1]')!.body).toBe("아빠·엄마가 함께 '목욕'을 완료했어요");
    expect(msgs.some((m) => m.to.includes('dad'))).toBe(false);
  });
  it('체크인 알림을 끈 사용자는 제외', () => {
    expect(planCheckinNotifications({ ...base, prefs: [pref('mom', { checkin_enabled: false })] })).toHaveLength(0);
  });
  it('일정 알림만 끈 사용자는 체크인 알림은 받는다', () => {
    expect(planCheckinNotifications({ ...base, prefs: [pref('mom', { schedule_enabled: false })] })).toHaveLength(2);
  });
  it('다른 공간 사용자에게는 가지 않는다', () => {
    const msgs = planCheckinNotifications({ ...base, prefs: [] });
    expect(msgs.some((m) => m.to.includes('other'))).toBe(false);
  });
  it('조사 선택(을/를, 이/가)', () => {
    expect(eulReul('목욕')).toBe('을');
    expect(eulReul('수유')).toBe('를');
    expect(eulReul('A')).toBe('를');
    expect(iGa('엄마')).toBe('가');
    expect(iGa('할머니')).toBe('가');
    expect(iGa('삼촌')).toBe('이');
    expect(planCheckinNotifications({ ...base, actorName: '삼촌', taskTitle: '약 먹이기', prefs: [] })[0].body).toBe("삼촌이 '약 먹이기'를 완료했어요");
  });
  it('문구', () => {
    expect(scheduleBody('약', 10)).toBe("'약' 10분 전이에요");
  });
});

describe('발송 유틸', () => {
  it('100개 단위로 묶는다', () => {
    expect(chunk(Array.from({ length: 250 }, (_, i) => i), 100).map((c) => c.length)).toEqual([100, 100, 50]);
  });
  it('DeviceNotRegistered 토큰만 골라낸다', () => {
    const msgs = [{ to: 'a' }, { to: 'b' }, { to: 'c' }];
    expect(deadTokens(msgs, [{ status: 'ok' }, { status: 'error', details: { error: 'DeviceNotRegistered' } }, { status: 'error', details: { error: 'MessageRateExceeded' } }])).toEqual(['b']);
  });
  it('시크릿 비교', () => {
    expect(secretsEqual('abc', 'abc')).toBe(true);
    expect(secretsEqual('abc', 'abd')).toBe(false);
    expect(secretsEqual('abc', 'abcd')).toBe(false);
    expect(secretsEqual('', '')).toBe(false);
    expect(secretsEqual(null, 'x')).toBe(false);
  });
  it('토큰 형식', () => {
    expect(isExpoPushToken('ExponentPushToken[xxx]')).toBe(true);
    expect(isExpoPushToken('abc')).toBe(false);
  });
});
