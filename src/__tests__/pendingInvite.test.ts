import AsyncStorage from '@react-native-async-storage/async-storage';
import { PENDING_INVITE_KEY, PENDING_INVITE_TTL_MS, usePendingInvite } from '@/lib/pendingInvite';
import { resolveRoute } from '@/lib/routeGuard';

const st = () => usePendingInvite.getState();

describe('pendingInvite', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    st().clear();
  });
  it('정규화해 보관, 무효 코드는 무시', () => {
    expect(st().capture('c6xl-eflb')).toBe(true);
    expect(st().code).toBe('C6XLEFLB');
    expect(st().capture('I0O1')).toBe(false);
    expect(st().capture(undefined)).toBe(false);
    expect(st().code).toBe('C6XLEFLB');
  });
  it('hydrate: 유효하면 복원, TTL 지나면 삭제', async () => {
    const now = 1_000_000_000;
    await AsyncStorage.setItem(PENDING_INVITE_KEY, JSON.stringify({ code: 'ABCD2345', savedAt: now - 1000 }));
    await st().hydrate(now);
    expect(st().code).toBe('ABCD2345');
    st().clear();
    await AsyncStorage.setItem(PENDING_INVITE_KEY, JSON.stringify({ code: 'ABCD2345', savedAt: now - PENDING_INVITE_TTL_MS - 1 }));
    await st().hydrate(now);
    expect(st().code).toBeNull();
    expect(await AsyncStorage.getItem(PENDING_INVITE_KEY)).toBeNull();
  });
  it('consume 은 돌려주고 지움', () => {
    st().capture('ABCD2345');
    expect(st().consume()).toBe('ABCD2345');
    expect(st().code).toBeNull();
  });
});

describe('routeGuard /invite', () => {
  it('상태와 무관하게 통과', () => {
    for (const status of ['signedOut', 'authed'] as const) {
      expect(resolveRoute({ status, hasSpace: false, pathname: '/invite' })).toBeNull();
    }
  });
});
