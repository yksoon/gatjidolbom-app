import { scheduleActionsTogether } from '@/lib/scheduleActions';

const m = (...ids: string[]) => ids.map((user_id) => ({ user_id })) as never;

describe('scheduleActionsTogether', () => {
  const base = { status: 'authed', ready: true, hasSpace: true, userId: 'me' };
  it('로그인 확인 중·구성원 로드 전에는 다시 등록하지 않는다', () => {
    expect(scheduleActionsTogether({ ...base, status: 'loading', members: m('me', 'a') })).toBeNull();
    expect(scheduleActionsTogether({ ...base, ready: false, members: undefined })).toBeNull();
  });
  it('로그아웃은 false', () => {
    expect(scheduleActionsTogether({ ...base, status: 'signedOut', members: undefined })).toBe(false);
  });
  it('본인 외 구성원이 정확히 1명일 때만 true', () => {
    expect(scheduleActionsTogether({ ...base, members: m('me') })).toBe(false);
    expect(scheduleActionsTogether({ ...base, members: m('me', 'a') })).toBe(true);
    expect(scheduleActionsTogether({ ...base, members: m('me', 'a', 'b') })).toBe(false);
  });
});
