// kakao-auth 의 순수 함수 (Deno API 미사용 -> Jest 로도 테스트한다).

export const KAKAO_APP_ID = 1682834;
export const MSG_KAKAO_AUTH_FAILED = '카카오 인증에 실패했어요. 다시 시도해 주세요.';
export const MSG_KAKAO_WRONG_APP = '다른 앱에서 발급된 카카오 로그인 정보예요.';

/** 카카오 계정 탈취 방지: 실제 이메일이 아니라 카카오 고유 ID 기반 가상 이메일로만 계정을 만든다 (네이버와 동일 정책). */
export function kakaoSyntheticEmail(kakaoId: string | number): string {
  return `kakao_${String(kakaoId).toLowerCase().replace(/[^a-z0-9_-]/g, '_')}@kakao.gatjidolbom.invalid`;
}

export interface KakaoMe {
  id?: number | string;
  kakao_account?: {
    email?: string;
    is_email_valid?: boolean;
    is_email_verified?: boolean;
    profile?: { nickname?: string; profile_image_url?: string; thumbnail_image_url?: string };
  };
  properties?: { nickname?: string; profile_image?: string };
}

/** 유효·인증된 이메일만 표시용으로 보관한다 (로그인 식별에는 쓰지 않는다). */
export function verifiedKakaoEmail(me: KakaoMe): string | null {
  const a = me.kakao_account;
  return a?.email && a.is_email_valid && a.is_email_verified ? a.email : null;
}

export function buildKakaoMetadata(me: KakaoMe) {
  const id = String(me.id);
  return {
    app_metadata: { provider: 'kakao', providers: ['kakao'] },
    user_metadata: {
      provider: 'kakao',
      kakao_id: id,
      full_name: me.kakao_account?.profile?.nickname ?? me.properties?.nickname ?? null,
      kakao_email: verifiedKakaoEmail(me),
      avatar_url: me.kakao_account?.profile?.profile_image_url ?? me.properties?.profile_image ?? null,
    },
  };
}

/** access_token_info 의 app_id 가 우리 앱(1682834)인지. 숫자·문자열 모두 허용. */
export function isOurKakaoApp(info: { app_id?: number | string } | null | undefined, expected = KAKAO_APP_ID): boolean {
  return !!info && Number(info.app_id) === expected;
}
