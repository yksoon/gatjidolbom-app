import { buildKakaoMetadata, isOurKakaoApp, kakaoSyntheticEmail, verifiedKakaoEmail } from '../../supabase/functions/kakao-auth/helpers';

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
    expect(m.user_metadata).toMatchObject({ kakao_id: '7', full_name: '엄마', kakao_email: 'a@b.com' });
    expect(m.user_metadata).not.toHaveProperty('avatar_url');
  });
  it('app_id 검증', () => {
    expect(isOurKakaoApp({ app_id: 1682834 })).toBe(true);
    expect(isOurKakaoApp({ app_id: '1682834' })).toBe(true);
    expect(isOurKakaoApp({ app_id: 1 })).toBe(false);
    expect(isOurKakaoApp(null)).toBe(false);
  });
});
