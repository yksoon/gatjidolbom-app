import { Share } from 'react-native';
import { buildInviteUrl, buildInviteShareMessage, shareInvite, INVITE_SHARE_URL, type ShareEnv } from '@/lib/inviteShare';
import { applyLanguagePref } from '@/i18n';

const base = (o: Partial<ShareEnv>): ShareEnv => ({ isWeb: false, copy: jest.fn(async () => 'copied' as const), ...o });

describe('inviteShare', () => {
  it('초대 URL 에 코드 포함', () => {
    expect(buildInviteUrl('abcdefgh')).toBe('https://yksoon.github.io/gatjidolbom/invite.html?code=ABCD-EFGH');
    applyLanguagePref('ko');
    expect(buildInviteShareMessage('abcdefgh')).toContain('invite.html?code=ABCD-EFGH');
  });
  afterEach(() => applyLanguagePref('system'));
  it('메시지에 포맷된 코드와 URL 포함 (ko/en)', () => {
    applyLanguagePref('ko');
    const ko = buildInviteShareMessage('abcdefgh');
    expect(ko).toContain('ABCD-EFGH');
    expect(ko).toContain(INVITE_SHARE_URL);
    applyLanguagePref('en');
    expect(buildInviteShareMessage('abcdefgh')).toContain('GatjiCare');
  });
  it('네이티브 shared / dismissed', async () => {
    expect(await shareInvite('abcdefgh', base({ nativeShare: async () => ({ action: Share.sharedAction }) }))).toBe('shared');
    expect(await shareInvite('abcdefgh', base({ nativeShare: async () => ({ action: Share.dismissedAction }) }))).toBe('dismissed');
  });
  it('네이티브 예외 -> copy 폴백', async () => {
    const env = base({ nativeShare: async () => { throw new Error('x'); } });
    expect(await shareInvite('abcdefgh', env)).toBe('copied');
    expect(env.copy).toHaveBeenCalled();
  });
  it('웹 webShare 성공 / AbortError / 기타 오류', async () => {
    expect(await shareInvite('abcdefgh', base({ isWeb: true, webShare: async () => {} }))).toBe('shared');
    expect(await shareInvite('abcdefgh', base({ isWeb: true, webShare: async () => { throw Object.assign(new Error('a'), { name: 'AbortError' }); } }))).toBe('dismissed');
    const env = base({ isWeb: true, webShare: async () => { throw new Error('x'); } });
    expect(await shareInvite('abcdefgh', env)).toBe('copied');
    expect(env.copy).toHaveBeenCalled();
  });
  it('웹 webShare 없음 -> copy 결과 전달', async () => {
    expect(await shareInvite('abcdefgh', base({ isWeb: true }))).toBe('copied');
    expect(await shareInvite('abcdefgh', base({ isWeb: true, copy: async () => 'manual' }))).toBe('manual');
  });
});
