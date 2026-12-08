import { Platform } from 'react-native';

/**
 * 개발·검증 도구 노출 여부. 스토어 출시 빌드(릴리스 네이티브·프로덕션 웹 export)에서는 꺼진다.
 * 켜는 법: 개발 모드(__DEV__) 또는 빌드 시 EXPO_PUBLIC_DEV_TOOLS=true (예: NAS 웹 프리뷰에서 플랜 전환 확인).
 * 플랜 전환 스위치(개발자 검증 카드)는 이 값이 true 일 때만 보인다. 결제 UI 는 PAID_UPSELL_VISIBLE.
 */
export const DEV_TOOLS_ENABLED: boolean = (typeof __DEV__ !== 'undefined' && __DEV__) || process.env.EXPO_PUBLIC_DEV_TOOLS === 'true';

/**
 * 유료 유도 UI(프리미엄 카드·잠금 칩·안내 시트) 노출 여부. 실제 StoreKit 결제가 가능한 iOS 앱에서 켜지고,
 * 개발·검증 모드(DEV_TOOLS_ENABLED)에서도 켠다. 웹·Android 에서는 결제 수단이 없어 숨긴다(이미 archiveEnabled 인 플랜의 기능은 그대로).
 */
export const PAID_UPSELL_VISIBLE: boolean = DEV_TOOLS_ENABLED || Platform.OS === 'ios';
