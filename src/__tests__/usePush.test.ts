import { usePush } from '@/store/usePush';

const rpc = jest.fn();
const del = jest.fn();
const upsert = jest.fn();
const mockClient = {
  rpc: (...a: unknown[]) => rpc(...a),
  from: (table: string) => ({
    delete: () => ({ eq: (c: string, v: string) => del(table, c, v) }),
    upsert: (...a: unknown[]) => upsert(table, ...a),
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { schedule_enabled: true, schedule_lead_minutes: 10, checkin_enabled: false }, error: null }) }) }),
  }),
};
jest.mock('@/lib/supabase', () => ({ getSupabase: () => mockClient }));
jest.mock('@/native/push', () => ({
  pushPlatform: 'ios',
  pushSupported: true,
  getPermission: jest.fn(async () => 'granted'),
  requestPermission: jest.fn(async () => 'granted'),
  getPushToken: jest.fn(async () => 'ExponentPushToken[abc]'),
}));

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ error: null });
  del.mockReset().mockResolvedValue({ error: null });
  upsert.mockReset().mockResolvedValue({ error: null });
});

describe('usePush', () => {
  it('sync: 권한이 허용이면 토큰을 RPC 로 등록하고 서버 설정을 불러온다', async () => {
    await usePush.getState().sync('u1');
    expect(rpc).toHaveBeenCalledWith('register_push_token', { p_token: 'ExponentPushToken[abc]', p_platform: 'ios', p_locale: 'ko' });
    expect(usePush.getState().token).toBe('ExponentPushToken[abc]');
    expect(usePush.getState().prefs).toEqual({ schedule_enabled: true, schedule_lead_minutes: 10, checkin_enabled: false });
  });
  it('updatePrefs: 일정/체크인 알림을 따로 저장', async () => {
    await usePush.getState().updatePrefs('u1', { checkin_enabled: true });
    expect(upsert).toHaveBeenCalledWith('notification_prefs', expect.objectContaining({ user_id: 'u1', checkin_enabled: true, schedule_lead_minutes: 10 }), { onConflict: 'user_id' });
  });
  it('unregister: 로그아웃/탈퇴 전 이 기기 토큰 삭제 후 상태 초기화', async () => {
    await usePush.getState().unregister();
    expect(del).toHaveBeenCalledWith('push_tokens', 'token', 'ExponentPushToken[abc]');
    expect(usePush.getState().token).toBeNull();
    expect(usePush.getState().permission).toBe('unknown');
  });
  it('unregister 는 서버 오류가 나도 던지지 않는다', async () => {
    await usePush.getState().sync('u1');
    del.mockRejectedValue(new Error('offline'));
    await expect(usePush.getState().unregister()).resolves.toBeUndefined();
  });
});
