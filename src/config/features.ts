/**
 * 개발·검증 도구 노출 여부. 스토어 출시 빌드(릴리스 네이티브·프로덕션 웹 export)에서는 꺼진다.
 * 켜는 법: 개발 모드(__DEV__) 또는 빌드 시 EXPO_PUBLIC_DEV_TOOLS=true (예: NAS 웹 프리뷰에서 플랜 전환 확인).
 * 결제·구독은 아직 출시 범위가 아니므로, 플랜 전환 스위치와 '유료 아카이브 살펴보기' 진입은 이 값이 true 일 때만 보인다.
 */
export const DEV_TOOLS_ENABLED: boolean = (typeof __DEV__ !== 'undefined' && __DEV__) || process.env.EXPO_PUBLIC_DEV_TOOLS === 'true';
