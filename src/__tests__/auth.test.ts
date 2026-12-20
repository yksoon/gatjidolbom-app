import { makeKst } from '@/domain/kst';
import { buildRedirectTo, NATIVE_REDIRECT, parseAuthParams, pickFlowType } from '@/lib/authFlow';
import { resolveRoute } from '@/lib/routeGuard';
import { execCommandCopy, copyText, type ClipboardEnv } from '@/lib/clipboard';
import { formatInviteCode, isPlausibleInviteCode, normalizeInviteCode } from '@/lib/inviteCode';
import { loginBlockReason, isProviderEnabled, msgServerOff } from '@/auth/providers';
import { mapAuthError, previewOrigin } from '@/auth/errors';
import { isTailscaleIpHost, namedAddressUrl } from '@/auth/hostHint';
import { buildNaverAuthorizeUrl, encodeNaverState, naverFunctionUrl } from '@/auth/naver';
import { applyRealtimeEvent, backoffMs, type RtEvent } from '@/data/realtime';
import { buildRedirect, decodeState, isAllowedRedirect, isEmailExistsError, syntheticEmail } from '../../supabase/functions/naver-auth/helpers';
import type { CheckinLog, ScheduleItem, SpaceMember } from '@/domain/types';

describe('flowType 자동 분기', () => {
  it('네이티브는 pkce', () => expect(pickFlowType({ isWeb: false })).toBe('pkce'));
  it('보안 컨텍스트 웹 + crypto.subtle 이면 pkce', () => expect(pickFlowType({ isWeb: true, isSecureContext: true, hasSubtle: true })).toBe('pkce'));
  it('HTTP 사설 IP 웹(crypto.subtle 없음)은 implicit', () => {
    expect(pickFlowType({ isWeb: true, isSecureContext: false, hasSubtle: false })).toBe('implicit');
    expect(pickFlowType({ isWeb: true, isSecureContext: true, hasSubtle: false })).toBe('implicit');
    expect(pickFlowType({ isWeb: true })).toBe('implicit');
  });
});

describe('redirectTo', () => {
  it('웹은 현재 origin + /auth/callback (하드코딩 없음)', () => {
    expect(buildRedirectTo({ isWeb: true, origin: 'http://100.64.1.2:8081' })).toBe('http://100.64.1.2:8081/auth/callback');
    expect(buildRedirectTo({ isWeb: true, origin: 'https://app.example.com' })).toBe('https://app.example.com/auth/callback');
  });
  it('네이티브는 앱 스킴', () => expect(buildRedirectTo({ isWeb: false })).toBe(NATIVE_REDIRECT));
  it('쿼리/해시를 모두 파싱', () => {
    expect(parseAuthParams('http://x/auth/callback#access_token=a&refresh_token=b&state=s')).toEqual({ access_token: 'a', refresh_token: 'b', state: 's' });
    expect(parseAuthParams('gatjidolbom://auth/callback?code=abc')).toEqual({ code: 'abc' });
    expect(parseAuthParams(null)).toEqual({});
  });
});

describe('라우팅 가드', () => {
  const g = (status: 'loading' | 'signedOut' | 'authed', hasSpace: boolean | null, pathname: string) => resolveRoute({ status, hasSpace, pathname });
  it('로딩 중에는 이동하지 않는다', () => expect(g('loading', null, '/')).toBeNull());
  it('로그인도 데모도 아니면 /login', () => {
    expect(g('signedOut', null, '/')).toBe('/login');
    expect(g('signedOut', null, '/calendar')).toBe('/login');
    expect(g('signedOut', null, '/onboarding')).toBe('/login');
    expect(g('signedOut', null, '/login')).toBeNull();
  });
  it('/auth/callback 은 항상 통과 (해시 보존)', () => {
    for (const s of ['signedOut', 'authed'] as const) expect(g(s, null, '/auth/callback')).toBeNull();
  });
  it('로그인했지만 공간이 없으면 /onboarding', () => {
    expect(g('authed', false, '/')).toBe('/onboarding');
    expect(g('authed', false, '/onboarding')).toBeNull();
    expect(g('authed', null, '/')).toBeNull();
  });
  it('공간이 있으면 앱으로', () => {
    expect(g('authed', true, '/login')).toBe('/');
    expect(g('authed', true, '/onboarding')).toBe('/');
    expect(g('authed', true, '/settings')).toBeNull();
  });
});

describe('클립보드 폴백', () => {
  const base = (o: Partial<ClipboardEnv>): ClipboardEnv => ({ isWeb: true, nativeSet: jest.fn(), ...o });
  it('navigator.clipboard 성공', async () => {
    const w = jest.fn().mockResolvedValue(undefined);
    expect(await copyText('ABC', base({ navigatorWrite: w }))).toBe('copied');
    expect(w).toHaveBeenCalledWith('ABC');
  });
  it('navigator 실패 -> execCommand 폴백', async () => {
    const exec = jest.fn().mockReturnValue(true);
    expect(await copyText('ABC', base({ navigatorWrite: jest.fn().mockRejectedValue(new Error('denied')), execCopy: exec }))).toBe('copied');
    expect(exec).toHaveBeenCalledWith('ABC');
  });
  it('navigator 없음(HTTP 사설 IP) -> execCommand', async () => {
    expect(await copyText('ABC', base({ execCopy: () => true }))).toBe('copied');
  });
  it('모두 실패하면 manual (선택 가능한 텍스트 모달)', async () => {
    expect(await copyText('ABC', base({ execCopy: () => false }))).toBe('manual');
    expect(await copyText('ABC', base({ execCopy: () => { throw new Error('x'); } }))).toBe('manual');
    expect(await copyText('ABC', base({}))).toBe('manual');
  });
  it('네이티브는 expo-clipboard', async () => {
    const set = jest.fn().mockResolvedValue(true);
    expect(await copyText('ABC', { isWeb: false, nativeSet: set })).toBe('copied');
    expect(await copyText('ABC', { isWeb: false, nativeSet: jest.fn().mockRejectedValue(new Error()) })).toBe('manual');
  });
  it('execCommandCopy 는 숨김 textarea 를 만들고 정리한다', () => {
    const ta: Record<string, unknown> = { style: {}, setAttribute: jest.fn(), focus: jest.fn(), select: jest.fn(), setSelectionRange: jest.fn() };
    const body = { appendChild: jest.fn(), removeChild: jest.fn() };
    const doc = { body, createElement: jest.fn(() => ta), execCommand: jest.fn(() => true) } as unknown as Document;
    expect(execCommandCopy('XYZ', doc)).toBe(true);
    expect(ta.value).toBe('XYZ');
    expect(doc.execCommand).toHaveBeenCalledWith('copy');
    expect(body.removeChild).toHaveBeenCalled();
  });
});

describe('초대 코드 유틸', () => {
  it('정규화/표시', () => {
    expect(normalizeInviteCode('abcd-efgh ')).toBe('ABCDEFGH');
    expect(formatInviteCode('abcdefgh')).toBe('ABCD-EFGH');
    expect(isPlausibleInviteCode('abcd-2345')).toBe(true);
    expect(isPlausibleInviteCode('ABC')).toBe(false);
    expect(isPlausibleInviteCode('ABCD-EF0I')).toBe(false); // 혼동 문자 제외
  });
});

describe('로그인 공급자 미설정 안내', () => {
  it('서버 미연결이면 서버 안내', () => expect(loginBlockReason('apple', { serverConfigured: false, env: {} })).toBe(msgServerOff()));
  it('공급자 키 미설정이면 해당 이름으로 안내', () => {
    expect(loginBlockReason('kakao', { serverConfigured: true, env: {} })).toBe('아직 카카오 로그인 키가 연결되지 않았어요.');
    expect(loginBlockReason('naver', { serverConfigured: true, env: { EXPO_PUBLIC_AUTH_NAVER_ENABLED: 'true' } })).toBe('아직 네이버 로그인 키가 연결되지 않았어요.');
  });
  it('플래그가 켜지면 통과', () => {
    expect(loginBlockReason('google', { serverConfigured: true, env: { EXPO_PUBLIC_AUTH_GOOGLE_ENABLED: 'true' } })).toBeNull();
    expect(isProviderEnabled('naver', { EXPO_PUBLIC_AUTH_NAVER_ENABLED: 'true', EXPO_PUBLIC_NAVER_CLIENT_ID: 'id' })).toBe(true);
  });
  it('오류 한국어 매핑', () => {
    expect(mapAuthError('Invalid login credentials')).toMatch(/비밀번호/);
    expect(mapAuthError('Email not confirmed')).toMatch(/확인 링크/);
    expect(mapAuthError('무료 플랜은 양육자 2명까지')).toBe('무료 플랜은 양육자 2명까지');
    expect(mapAuthError('weird')).toMatch(/문제가 생겼어요/);
  });
});

describe('네이버 플로우', () => {
  it('클라이언트가 만든 state 를 Edge Function 이 해석한다', () => {
    const st = encodeNaverState('http://192.168.0.5:8081/auth/callback', 'abcdef123456');
    expect(decodeState(st)).toEqual({ r: 'http://192.168.0.5:8081/auth/callback', n: 'abcdef123456' });
    expect(decodeState('###')).toBeNull();
    expect(decodeState(null)).toBeNull();
  });
  it('authorize URL 은 함수 URL 을 redirect_uri 로 쓴다', () => {
    const u = new URL(buildNaverAuthorizeUrl({ clientId: 'cid', supabaseUrl: 'https://p.supabase.co/', redirectTo: 'gatjidolbom://auth/callback', nonce: 'n'.repeat(8) }));
    expect(u.origin + u.pathname).toBe('https://nid.naver.com/oauth2.0/authorize');
    expect(u.searchParams.get('redirect_uri')).toBe(naverFunctionUrl('https://p.supabase.co'));
    expect(u.searchParams.get('redirect_uri')).toBe('https://p.supabase.co/functions/v1/naver-auth');
  });
  it('redirect 허용 목록 (open redirect 방지)', () => {
    expect(isAllowedRedirect('gatjidolbom://auth/callback')).toBe(true);
    expect(isAllowedRedirect('gatjidolbom://evil')).toBe(false);
    expect(isAllowedRedirect('http://100.101.2.3:8081/auth/callback')).toBe(true);
    expect(isAllowedRedirect('http://192.168.0.9:8081/auth/callback')).toBe(true);
    expect(isAllowedRedirect('http://localhost:8081/auth/callback')).toBe(true);
    expect(isAllowedRedirect('https://evil.example.com/auth/callback')).toBe(false);
    expect(isAllowedRedirect('https://app.example.com/auth/callback', ['https://app.example.com'])).toBe(true);
    expect(isAllowedRedirect('http://192.168.0.9:8081/other')).toBe(false);
    expect(isAllowedRedirect('javascript:alert(1)')).toBe(false);
  });
  it('가상 이메일·해시 redirect', () => {
    expect(syntheticEmail('Abc_123')).toBe('naver_abc_123@naver.gatjidolbom.invalid');
    expect(buildRedirect('gatjidolbom://auth/callback', { access_token: 'a', state: 's' })).toBe('gatjidolbom://auth/callback#access_token=a&state=s');
  });
});

describe('Realtime 이벤트 반영 (순수 함수)', () => {
  const log = (id: string, at: string, extra: Partial<CheckinLog> = {}): CheckinLog => ({ id, space_id: 's', schedule_item_id: null, actor_user_id: 'u1', with_user_ids: [], category: 'nap', time_slot: 'night', checked_at: at, note: null, reaction: null, ...extra });
  const ev = (table: string, eventType: RtEvent['eventType'], n: object | null, o: object | null = null): RtEvent => ({ table, eventType, new: n as RtEvent['new'], old: o as RtEvent['old'] });

  const D1 = makeKst(2026, 12, 1, 12).toISOString();
  const D2 = makeKst(2026, 12, 2, 12).toISOString();
  it('배우자 체크인 INSERT 는 로드된(ready) 날짜면 시간순으로 추가되고 중복 이벤트는 멱등', () => {
    const state = { logs: [log('a', D1)], logDays: { '2026-12-01': 'ready', '2026-12-02': 'ready' } as const };
    const e = ev('checkin_logs', 'INSERT', { ...log('b', D2), applied_weight: '1.50' });
    const p1 = applyRealtimeEvent(state, e);
    expect(p1.logs?.map((l) => l.id)).toEqual(['a', 'b']);
    expect(p1.logs?.[1]).not.toHaveProperty('applied_weight');
    expect(applyRealtimeEvent({ ...state, logs: p1.logs }, e).logs).toHaveLength(2);
  });
  it('로드 전(없음/loading/error) 날짜의 INSERT·UPDATE 는 무시, DELETE 는 항상 제거', () => {
    const state = { logs: [log('a', D1)], logDays: { '2026-12-01': 'ready', '2026-12-02': 'loading' } as const };
    expect(applyRealtimeEvent(state, ev('checkin_logs', 'INSERT', log('b', D2)))).toEqual({});
    expect(applyRealtimeEvent(state, ev('checkin_logs', 'INSERT', log('c', makeKst(2026, 11, 5, 9).toISOString())))).toEqual({});
    expect(applyRealtimeEvent({ logs: [log('a', D1)] }, ev('checkin_logs', 'INSERT', log('b', D1)))).toEqual({});
    expect(applyRealtimeEvent({ logs: [log('a', D1)] }, ev('checkin_logs', 'DELETE', null, { id: 'a' })).logs).toEqual([]);
  });
  it('리액션 UPDATE / 체크인 취소 DELETE', () => {
    const state = { logs: [log('a', D1)], logDays: { '2026-12-01': 'ready' } as const };
    expect(applyRealtimeEvent(state, ev('checkin_logs', 'UPDATE', log('a', D1, { reaction: 'heart' }))).logs?.[0].reaction).toBe('heart');
    expect(applyRealtimeEvent(state, ev('checkin_logs', 'DELETE', null, { id: 'a' })).logs).toEqual([]);
  });
  it('task_weights 이벤트는 더 이상 처리하지 않는다', () => {
    expect(applyRealtimeEvent({}, ev('task_weights', 'UPDATE', { id: '1', weight: '2.00' }))).toEqual({});
  });
  it('일정은 HH:mm 로 정규화하고 시간순 정렬, 삭제 반영', () => {
    const it = (id: string, t: string): ScheduleItem => ({ id, space_id: 's', title: id, category: 'nap', schedule_type: 'recurring', scheduled_time: t, scheduled_date: null, recurrence_days: [1], is_active: true, created_at: '' });
    const out = applyRealtimeEvent({ schedule: [it('a', '09:00')] }, ev('schedule_items', 'INSERT', it('b', '07:30:00')));
    expect(out.schedule?.map((s) => [s.id, s.scheduled_time])).toEqual([['b', '07:30'], ['a', '09:00']]);
    expect(applyRealtimeEvent(out, ev('schedule_items', 'DELETE', null, { id: 'a' })).schedule?.map((s) => s.id)).toEqual(['b']);
  });
  it('배우자 합류(space_members INSERT)와 공간 이름 변경(care_spaces UPDATE)', () => {
    const m = (id: string, at: string): SpaceMember => ({ id, space_id: 's', user_id: id, display_name: id, role: 'parent', push_token: null, joined_at: at });
    expect(applyRealtimeEvent({ members: [m('a', '2026-01-01')] }, ev('space_members', 'INSERT', m('b', '2026-02-01'))).members).toHaveLength(2);
    const space = { id: 's', name: '옛', plan_tier: 'free', ads_removed: false, archive_retention_days: 30, subscription_expires_at: null, created_at: '' } as const;
    expect(applyRealtimeEvent({ space }, ev('care_spaces', 'UPDATE', { ...space, name: '새' })).space?.name).toBe('새');
    expect(applyRealtimeEvent({ space }, ev('care_spaces', 'UPDATE', { ...space, id: 'other', name: 'x' }))).toEqual({});
    expect(applyRealtimeEvent({ space }, ev('care_spaces', 'UPDATE', { ...space, baby_name: '하린', baby_birth_date: '2026-01-01' })).space).toMatchObject({ baby_name: '하린', baby_birth_date: '2026-01-01' });
    expect(applyRealtimeEvent({}, ev('unknown', 'INSERT', { id: '1' }))).toEqual({});
  });
  it('재연결 백오프는 1s 부터 2배, 최대 30s', () => {
    expect([0, 1, 2, 3, 10].map(backoffMs)).toEqual([1000, 2000, 4000, 8000, 30000]);
  });
  it('WAF 차단(403/HTML/AuthUnknownError)은 이름 주소 안내', () => {
    const host = 'sa6400.example.ts.net:8081';
    expect(mapAuthError({ message: 'x', status: 403 }, host)).toContain('http://sa6400.example.ts.net:8081');
    expect(mapAuthError({ message: 'Unexpected token < in JSON', name: 'AuthUnknownError' }, host)).toMatch(/보안 필터/);
    expect(mapAuthError('<!DOCTYPE html><title>Attention Required! | Cloudflare</title>', null)).toMatch(/ts\.net/);
  });
  it('일반 문구에는 짧은 오류 코드 덧붙임, 비밀값은 없음', () => {
    expect(mapAuthError({ message: 'weird', status: 500 })).toBe('문제가 생겼어요. 잠시 후 다시 시도해 주세요. (오류 코드: 500)');
    expect(mapAuthError({ message: 'weird', code: 'unexpected_failure' })).toMatch(/unexpected_failure/);
    expect(mapAuthError({ message: 'weird', code: 'eyJ secret token with spaces' })).not.toMatch(/오류 코드/);
    expect(mapAuthError('weird')).not.toMatch(/오류 코드/);
  });
  it('IP 호스트 감지·이름 주소 링크', () => {
    expect(isTailscaleIpHost('100.101.102.103')).toBe(true);
    expect(isTailscaleIpHost('192.168.0.5')).toBe(false);
    expect(isTailscaleIpHost('sa6400.tail1.ts.net')).toBe(false);
    expect(isTailscaleIpHost('100.1.2.999')).toBe(false);
    expect(previewOrigin('https://a.ts.net:8081/')).toBe('https://a.ts.net:8081');
    expect(namedAddressUrl('a.ts.net:8081', '/login', '?x=1')).toBe('http://a.ts.net:8081/login?x=1');
    expect(namedAddressUrl(undefined, '/login')).toBeNull();
  });
});

describe('isEmailExistsError', () => {
  it('이미 존재하는 이메일 오류만 true', () => {
    expect(isEmailExistsError({ code: 'email_exists' })).toBe(true);
    expect(isEmailExistsError({ status: 422, message: 'A user with this email address has already been registered' })).toBe(true);
    expect(isEmailExistsError({ status: 500, message: 'boom' })).toBe(false);
    expect(isEmailExistsError(null)).toBe(false);
  });
});
