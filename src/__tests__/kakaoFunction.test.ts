import { buildKakaoAuthorizeUrl, isKakaoStateValid, kakaoFunctionUrl } from '@/auth/kakaoWeb';
import { buildKakaoMetadata, isAllowedKakaoRedirect, isOurKakaoApp, kakaoSyntheticEmail, verifiedKakaoEmail } from '../../supabase/functions/kakao-auth/helpers';

describe('kakao-auth helpers', () => {
  it('가상 이메일은 카카오 ID 기반', () => {
    expect(kakaoSyntheticEmail(12345)).toBe('kakao_12345@kakao.gatjidolbom.invalid');
    expect(kakaoSyntheticEmail('A/b')).toBe('kakao_a_b@kakao.gatjidolbom.invalid');
  });
  it('인증된 이메일만 표시용으로 반환', () => {
    expect(verifiedKakaoEmail({ kakao_account: { email: 'a@b.com', is_email_valid: true, is_email_verified: true } })).toBe('a@b.com');
    expect(verifiedKakaoEmail({ kakao_account: { email: 'a@b.com', is_email_valid: true, is_email_verified: false } })).toBeNull();
    expect(verifiedKakaoEmail({})).toBeNull();
  });
  it('메타데이터: 실제 이메일은 kakao_email 에만', () => {
    const m = buildKakaoMetadata({ id: 7, kakao_account: { email: 'a@b.com', is_email_valid: true, is_email_verified: true, profile: { nickname: '엄마', profile_image_url: 'u' } } });
    expect(m.app_metadata).toEqual({ provider: 'kakao', providers: ['kakao'] });
    expect(m.user_metadata).toMatchObject({ kakao_id: '7', kakao_email: 'a@b.com' });
    expect(m.user_metadata).not.toHaveProperty('full_name');
    expect(m.user_metadata).not.toHaveProperty('avatar_url');
  });
  it('app_id 검증', () => {
    expect(isOurKakaoApp({ app_id: 1682834 })).toBe(true);
    expect(isOurKakaoApp({ app_id: '1682834' })).toBe(true);
    expect(isOurKakaoApp({ app_id: 1 })).toBe(false);
    expect(isOurKakaoApp(null)).toBe(false);
  });
  it('웹 authorize URL 은 account_email 만 요청', () => {
    const u = new URL(buildKakaoAuthorizeUrl({ restKey: 'k', supabaseUrl: 'https://p.supabase.co/', redirectTo: 'https://x/auth/callback', nonce: 'n'.repeat(16) }));
    expect(u.origin + u.pathname).toBe('https://kauth.kakao.com/oauth/authorize');
    expect(u.searchParams.get('scope')).toBe('account_email');
    expect(u.searchParams.get('redirect_uri')).toBe(kakaoFunctionUrl('https://p.supabase.co'));
    expect(u.searchParams.get('redirect_uri')).toBe('https://p.supabase.co/functions/v1/kakao-auth');
  });
});

describe('kakao 리다이렉트/state 검증', () => {
  const extra = ['https://app.example.com'];
  it('사설 IP·임의 origin 거부', () => {
    expect(isAllowedKakaoRedirect('http://192.168.0.5:8081/auth/callback', extra)).toBe(false);
    expect(isAllowedKakaoRedirect('http://100.64.1.2:8081/auth/callback', extra)).toBe(false);
    expect(isAllowedKakaoRedirect('http://localhost:8081/auth/callback', extra)).toBe(false);
    expect(isAllowedKakaoRedirect('https://evil.com/auth/callback', extra)).toBe(false);
    expect(isAllowedKakaoRedirect('https://app.example.com/other', extra)).toBe(false);
    expect(isAllowedKakaoRedirect('https://evil.com/auth/callback')).toBe(false);
  });
  it('허용 origin·앱 스킴 통과', () => {
    expect(isAllowedKakaoRedirect('https://app.example.com/auth/callback', extra)).toBe(true);
    expect(isAllowedKakaoRedirect('gatjidolbom://auth/callback')).toBe(true);
    expect(isAllowedKakaoRedirect('gatjidolbom://evil/callback')).toBe(false);
  });
  it('state 누락·불일치 거부', () => {
    expect(isKakaoStateValid(null, 'abc')).toBe(false);
    expect(isKakaoStateValid('abc', undefined)).toBe(false);
    expect(isKakaoStateValid('abc', 'abd')).toBe(false);
    expect(isKakaoStateValid('abc', 'abc')).toBe(true);
  });
});
