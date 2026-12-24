import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { reconcileDays, shouldRequestReview, type ReviewInput } from '@/domain/reviewPrompt';
import { clearReviewAccountData, maybeRequestReview, noteReviewBlocker, resetReviewBlockerForTest, REVIEW_KEY, syncReviewDays } from '@/lib/reviewPrompt';
import { useStoreReviewPrompt } from '@/hooks/useStoreReviewPrompt';
import { useApp } from '@/store/useApp';
import { useIap } from '@/store/useIap';
import type { CheckinLog } from '@/domain/types';

const mockAvail = jest.fn();
const mockReq = jest.fn();
jest.mock('@/native/storeReview', () => ({
  isStoreReviewAvailable: () => mockAvail(),
  requestStoreReview: () => mockReq(),
}));
jest.mock('@/config/features', () => ({ DEV_TOOLS_ENABLED: false, PAID_UPSELL_VISIBLE: false, STORE_REVIEW_PLATFORMS: ['ios'] }));

const DAY = 24 * 60 * 60 * 1000;
const base: ReviewInput = { days: ['2026-12-20', '2026-12-21'], today: '2026-12-23', now: 1_800_000_000_000, appVersion: '1.1.1', lastRequestedAt: null, lastRequestedVersion: null, blocked: false };
const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
const origOS = Platform.OS;

describe('reconcileDays', () => {
  it('오늘 키만 추가·제거하고 중복 제거, 최근 10개 유지', () => {
    expect(reconcileDays(['a', 'b'], 'c', true)).toEqual(['a', 'b', 'c']);
    expect(reconcileDays(['a', 'c', 'c'], 'c', true)).toEqual(['a', 'c']);
    expect(reconcileDays(['a', 'c'], 'c', false)).toEqual(['a']);
    const many = Array.from({ length: 12 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    expect(reconcileDays(many, '2026-12-23', true)).toHaveLength(10);
  });
});

describe('shouldRequestReview', () => {
  it('2일은 안 되고 3일(비연속 포함)은 된다', () => {
    expect(shouldRequestReview({ ...base, days: ['2026-12-21'] })).toBe(false);
    expect(shouldRequestReview(base)).toBe(true);
    expect(shouldRequestReview({ ...base, days: ['2026-12-01', '2026-12-10'] })).toBe(true);
  });
  it('같은 날 여러 번은 1일로 센다', () => {
    expect(shouldRequestReview({ ...base, days: ['2026-12-21', '2026-12-23', '2026-12-23'] })).toBe(false);
  });
  it('120일 경계', () => {
    expect(shouldRequestReview({ ...base, lastRequestedAt: base.now - 119 * DAY, lastRequestedVersion: '1.0.0' })).toBe(false);
    expect(shouldRequestReview({ ...base, lastRequestedAt: base.now - 120 * DAY, lastRequestedVersion: '1.0.0' })).toBe(true);
  });
  it('같은 버전 불가, 새 버전은 가능', () => {
    expect(shouldRequestReview({ ...base, lastRequestedVersion: '1.1.1' })).toBe(false);
    expect(shouldRequestReview({ ...base, lastRequestedAt: base.now - 200 * DAY, lastRequestedVersion: '1.1.0' })).toBe(true);
  });
  it('버전 없음·blocked 불가', () => {
    expect(shouldRequestReview({ ...base, appVersion: null })).toBe(false);
    expect(shouldRequestReview({ ...base, blocked: true })).toBe(false);
  });
});

const read = async () => JSON.parse((await AsyncStorage.getItem(REVIEW_KEY)) ?? 'null');

describe('lib/reviewPrompt', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    resetReviewBlockerForTest();
    mockAvail.mockReset().mockResolvedValue(true);
    mockReq.mockReset().mockResolvedValue(true);
    setOS('ios');
  });
  afterAll(() => setOS(origOS));
  const NOW = 1_800_000_000_000;
  const args = { userId: 'u1', today: '2026-12-23', hasOwnToday: true, now: NOW, version: '1.1.1' };

  it('3일 누적이면 요청 이력을 먼저 저장하고 요청한다', async () => {
    await syncReviewDays('u1', '2026-12-20', true);
    await syncReviewDays('u1', '2026-12-21', true);
    expect(await maybeRequestReview(args)).toBe(true);
    expect(mockReq).toHaveBeenCalledTimes(1);
    expect(await read()).toMatchObject({ lastRequestedAt: NOW, lastRequestedVersion: '1.1.1' });
    expect(await maybeRequestReview(args)).toBe(false);
  });
  it('2일이면 요청 안 함, 되돌리면 오늘이 빠진다', async () => {
    await syncReviewDays('u1', '2026-12-21', true);
    expect(await maybeRequestReview(args)).toBe(false);
    await syncReviewDays('u1', '2026-12-23', true);
    await syncReviewDays('u1', '2026-12-23', false);
    expect((await read()).days).toEqual(['2026-12-21']);
  });
  it('계정이 바뀌면 days만 초기화하고 이력은 유지', async () => {
    await AsyncStorage.setItem(REVIEW_KEY, JSON.stringify({ userId: 'u0', days: ['2026-12-01', '2026-12-02'], lastRequestedAt: 5, lastRequestedVersion: '1.0.0' }));
    await syncReviewDays('u1', '2026-12-23', true);
    expect(await read()).toEqual({ userId: 'u1', days: ['2026-12-23'], lastRequestedAt: 5, lastRequestedVersion: '1.0.0' });
  });
  it('탈퇴 시 userId·days 삭제', async () => {
    await syncReviewDays('u1', '2026-12-23', true);
    await clearReviewAccountData();
    expect(await read()).toMatchObject({ userId: null, days: [] });
  });
  it('손상된 값·읽기·쓰기 실패면 요청하지 않는다', async () => {
    await AsyncStorage.setItem(REVIEW_KEY, '{bad');
    expect(await maybeRequestReview(args)).toBe(false);
    await AsyncStorage.setItem(REVIEW_KEY, JSON.stringify({ userId: 'u1', days: ['2026-12-20', '2026-12-21'], lastRequestedAt: null, lastRequestedVersion: null }));
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('x'));
    expect(await maybeRequestReview(args)).toBe(false);
    expect(mockReq).not.toHaveBeenCalled();
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('x'));
    expect(await maybeRequestReview(args)).toBe(false);
  });
  it('네이티브 모듈 없음이면 이력도 남기지 않고 요청 안 함', async () => {
    await AsyncStorage.setItem(REVIEW_KEY, JSON.stringify({ userId: 'u1', days: ['2026-12-20', '2026-12-21'], lastRequestedAt: null, lastRequestedVersion: null }));
    mockAvail.mockResolvedValue(false);
    expect(await maybeRequestReview(args)).toBe(false);
    expect((await read()).lastRequestedAt).toBeNull();
  });
  it('최근 오류(blocked)·Android·웹은 요청 안 함', async () => {
    await AsyncStorage.setItem(REVIEW_KEY, JSON.stringify({ userId: 'u1', days: ['2026-12-20', '2026-12-21'], lastRequestedAt: null, lastRequestedVersion: null }));
    noteReviewBlocker(NOW - 1000);
    expect(await maybeRequestReview(args)).toBe(false);
    resetReviewBlockerForTest();
    setOS('android');
    expect(await maybeRequestReview(args)).toBe(false);
    setOS('web');
    expect(await maybeRequestReview(args)).toBe(false);
    expect(mockReq).not.toHaveBeenCalled();
  });
});

describe('useStoreReviewPrompt', () => {
  const log = (actor: string): CheckinLog => ({ id: 'l', schedule_item_id: 's', actor_user_id: actor, checked_at: '2026-12-23T01:00:00.000Z' } as unknown as CheckinLog);
  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    await AsyncStorage.clear();
    resetReviewBlockerForTest();
    mockAvail.mockReset().mockResolvedValue(true);
    mockReq.mockReset().mockResolvedValue(true);
    setOS('ios');
    useApp.setState({ error: null } as never);
    useIap.setState({ busy: false } as never);
    await AsyncStorage.setItem(REVIEW_KEY, JSON.stringify({ userId: 'u1', days: ['2026-12-20', '2026-12-21'], lastRequestedAt: null, lastRequestedVersion: null }));
  });
  afterEach(() => jest.useRealTimers());
  afterAll(() => setOS(origOS));
  const logs = [log('u1')];
  const mount = async () => renderHook(() => useStoreReviewPrompt(logs, 'u1', '2026-12-23', true));
  const flush = async (ms: number) => { await act(async () => { await jest.advanceTimersByTimeAsync(ms); for (let i = 0; i < 30; i++) await Promise.resolve(); }); };

  it('마운트만으로는 요청하지 않고, 완료 2초 뒤 한 번 요청한다', async () => {
    const { result } = await mount();
    await flush(5000);
    expect(mockReq).not.toHaveBeenCalled();
    await act(async () => { result.current.schedule(); });
    await flush(1999);
    expect(mockReq).not.toHaveBeenCalled();
    await flush(2);
    expect(mockReq).toHaveBeenCalledTimes(1);
  });
  it('대기 중 터치하면 취소', async () => {
    const { result } = await mount();
    await act(async () => { result.current.schedule(); });
    await flush(1000);
    await act(async () => { result.current.onTouchStart(); });
    await flush(3000);
    expect(mockReq).not.toHaveBeenCalled();
  });
  it('대기 중 언마운트(탭 이탈)·앱 비활성이면 취소', async () => {
    const a = await mount();
    await act(async () => { a.result.current.schedule(); });
    await act(async () => { a.unmount(); });
    await flush(3000);
    expect(mockReq).not.toHaveBeenCalled();
    const b = await mount();
    await act(async () => { b.result.current.schedule(); });
    const prev = Object.getOwnPropertyDescriptor(AppState, 'currentState');
    Object.defineProperty(AppState, 'currentState', { value: 'background', configurable: true });
    await flush(3000);
    expect(mockReq).not.toHaveBeenCalled();
    if (prev) Object.defineProperty(AppState, 'currentState', prev);
  });
  it('checkIn 실패(noteError)나 오류 발생 시 요청하지 않는다', async () => {
    const a = await mount();
    await act(async () => { a.result.current.schedule(); });
    await act(async () => { a.result.current.noteError(); });
    await flush(3000);
    expect(mockReq).not.toHaveBeenCalled();
    await act(async () => { a.result.current.schedule(); });
    await flush(3000);
    expect(mockReq).not.toHaveBeenCalled(); // 60초 차단
  });
  it('schedule 호출이 없으면(알림·빠른 기록 완료) 요청하지 않는다', async () => {
    await mount();
    await flush(10000);
    expect(mockReq).not.toHaveBeenCalled();
  });
});

describe('storeReview.native 모듈 없음', () => {
  it('ExpoStoreReview 네이티브 모듈이 없으면 false', async () => {
    jest.resetModules();
    jest.doMock('expo', () => ({ requireOptionalNativeModule: () => null }));
    jest.unmock('@/native/storeReview');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const m = require('../native/storeReview.native') as typeof import('../native/storeReview');
    expect(await m.isStoreReviewAvailable()).toBe(false);
    expect(await m.requestStoreReview()).toBe(false);
  });
});
