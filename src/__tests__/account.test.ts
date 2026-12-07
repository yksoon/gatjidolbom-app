import { accountEmail, accountLabel, detectAuthProvider, displayEmail } from '@/auth/account';

describe('로그인 공급자 판별', () => {
  it('app_metadata.provider 우선', () => {
    expect(detectAuthProvider({ app_metadata: { provider: 'apple', providers: ['apple'] } })).toBe('apple');
    expect(detectAuthProvider({ app_metadata: { provider: 'kakao' } })).toBe('kakao');
    expect(detectAuthProvider({ app_metadata: { provider: 'email', providers: ['email'] } })).toBe('email');
  });
  it('provider 없으면 providers 의 소셜 우선', () => {
    expect(detectAuthProvider({ app_metadata: { providers: ['email', 'google'] } })).toBe('google');
    expect(detectAuthProvider({ app_metadata: { providers: ['email'] } })).toBe('email');
  });
  it('네이버는 가상 이메일·메타데이터로 보정', () => {
    expect(detectAuthProvider({ email: 'naver_1@naver.gatjidolbom.invalid', app_metadata: { provider: 'email' } })).toBe('naver');
    expect(detectAuthProvider({ user_metadata: { provider: 'naver' }, app_metadata: { provider: 'email' } })).toBe('naver');
  });
  it('카카오 가상 이메일·메타데이터로 보정', () => {
    expect(detectAuthProvider({ email: 'kakao_1@kakao.gatjidolbom.invalid', app_metadata: { provider: 'email' } })).toBe('kakao');
    expect(detectAuthProvider({ user_metadata: { provider: 'kakao' }, app_metadata: { provider: 'email' } })).toBe('kakao');
  });
  it('알 수 없으면 unknown', () => {
    expect(detectAuthProvider(null)).toBe('unknown');
    expect(detectAuthProvider({})).toBe('unknown');
  });
});

describe('이메일 표시 규칙', () => {
  it('Apple 릴레이는 숨김', () => expect(displayEmail('abc@privaterelay.appleid.com', 'apple')).toBe('이메일 비공개(Apple 이메일 가리기)'));
  it('네이버 가상 이메일은 숨김', () => expect(displayEmail('naver_1@naver.gatjidolbom.invalid', 'naver')).not.toContain('invalid'));
  it('실제 이메일은 그대로', () => expect(displayEmail('a@b.com', 'google')).toBe('a@b.com'));
  it('없으면 안내', () => expect(displayEmail(null, 'email')).toBe('이메일 정보 없음'));
});

describe('계정 카드 실제 이메일', () => {
  it('네이버/카카오는 user_metadata 의 실제 이메일', () => {
    expect(accountEmail({ email: 'naver_1@naver.gatjidolbom.invalid', app_metadata: { provider: 'naver' }, user_metadata: { naver_email: 'n@naver.com' } })).toBe('n@naver.com');
    expect(accountEmail({ email: 'kakao_1@kakao.gatjidolbom.invalid', app_metadata: { provider: 'kakao' }, user_metadata: { kakao_email: 'k@kakao.com' } })).toBe('k@kakao.com');
  });
  it('실제 이메일이 없으면 null (가상 이메일 노출 금지)', () => {
    expect(accountEmail({ email: 'naver_1@naver.gatjidolbom.invalid', app_metadata: { provider: 'naver' } })).toBeNull();
    expect(accountEmail({ email: 'kakao_1@kakao.gatjidolbom.invalid', app_metadata: { provider: 'kakao' } })).toBeNull();
    expect(displayEmail(null, 'kakao')).toContain('카카오');
  });
  it('Google·이메일·Apple 은 user.email', () => {
    expect(accountEmail({ email: 'g@gmail.com', app_metadata: { provider: 'google' } })).toBe('g@gmail.com');
    expect(accountEmail({ email: 'a@privaterelay.appleid.com', app_metadata: { provider: 'apple' } })).toBe('a@privaterelay.appleid.com');
    expect(displayEmail(accountEmail({ email: 'a@privaterelay.appleid.com', app_metadata: { provider: 'apple' } }), 'apple')).toBe('이메일 비공개(Apple 이메일 가리기)');
    expect(accountEmail(null)).toBeNull();
  });
});

describe('계정 라벨', () => {
  it('호칭 + 공급자', () => expect(accountLabel('apple', '엄마')).toBe('엄마 · Apple로 로그인 중'));
  it('호칭 없음', () => {
    expect(accountLabel('kakao')).toBe('카카오로 로그인 중');
    expect(accountLabel('email', ' ')).toBe('이메일로 로그인 중');
  });
});
