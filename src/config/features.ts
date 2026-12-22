import { Platform } from 'react-native';

/**
 * 개발·검증 도구 노출 여부. 스토어 출시 빌드(릴리스 네이티브·프로덕션 웹 export)에서는 꺼진다.
 * 켜는 법: 개발 모드(__DEV__) 또는 빌드 시 EXPO_PUBLIC_DEV_TOOLS=true (예: NAS 웹 프리뷰에서 플랜 전환 확인).
 * 플랜 전환 스위치(개발자 검증 카드)는 이 값이 true 일 때만 보인다. 결제 UI 는 PAID_UPSELL_VISIBLE.
 */
export const DEV_TOOLS_ENABLED: boolean = (typeof __DEV__ !== 'undefined' && __DEV__) || process.env.EXPO_PUBLIC_DEV_TOOLS === 'true';

/**
 * 인앱결제(프리미엄) 출시 스위치. 1.0.0 은 무료 출시라 false(결제 UI·StoreKit 호출 모두 없음).
 * 유료를 켜는 버전에서 true 로 바꾸고 새 빌드를 낸다. (ASC 유료 앱 계약·인앱 상품 심사 포함 필요)
 */
export const IAP_RELEASE_ENABLED = false;

/**
 * 유료 유도 UI(프리미엄 카드·잠금 칩·안내 시트) 노출 여부. IAP_RELEASE_ENABLED 가 켜진 iOS 앱에서 켜지고,
 * 개발·검증 모드(DEV_TOOLS_ENABLED)에서도 켠다. 웹·Android 에서는 결제 수단이 없어 숨긴다(이미 archiveEnabled 인 플랜의 기능은 그대로).
 */
export const PAID_UPSELL_VISIBLE: boolean = DEV_TOOLS_ENABLED || (IAP_RELEASE_ENABLED && Platform.OS === 'ios');

/**
 * 일정 알림 '완료' 액션을 눌렀을 때 앱을 앞으로 열지 여부. false 면 백그라운드에서 바로 체크인한다.
 * 실기기에서 백그라운드 처리가 불안정하면 true 로 바꿔 OTA 로 배포한다.
 */
export const QUICK_DONE_OPENS_APP = false;

/**
 * 설정의 '별점 남기기' 링크를 노출할 플랫폼. Android 정식 출시 후 'android' 를 추가하면 켜진다. 웹은 항상 제외.
 */
export const STORE_REVIEW_PLATFORMS: readonly string[] = ['ios'];
