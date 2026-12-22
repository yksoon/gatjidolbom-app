# SPEC — 스토어 별점 유도 2단계 (2026-12-23)

## Goal & Release Type
단계 A(main): 설정에 iOS 전용 '별점 남기기' 행. [배포 유형: JS-OTA, 사용자 승인됨] 1.1.0 런타임만, 1.0.6 백포트 없음. SQL·Edge 없음.
단계 B(로컬 브랜치 `feature/store-review`): 돌봄 완료 누적 3일 이상이면 OS 공식 별점 팝업. [배포 유형: Native-Build, 1.1.1용] **코드 준비까지만. 빌드·제출·OTA·push·main 병합 금지.** 빌드 플랫폼은 1.1.1 때 결정.
개인정보: A·B 모두 수집 항목 변동 없음(날짜·요청 이력은 기기 로컬에만, 서버 전송 없음). 방침 갱신 불필요. DESIGN/UIUX/DOCS 호출 없음(기존 행 스타일 재사용).

## [DEV] Tasks — 공통
- 작업 전 graphify query/explain/path로 관련 코드를 먼저 찾고 그래프가 가리킨 파일만 열 것. 수정 후 `graphify update .`.
- 순서: A 구현 → QA PASS → main 커밋 → OTA → push·`v1.1.0` 태그 이동(CLAUDE.md 절차) → 그 커밋에서 B 분기.

## [DEV] 단계 A (main)
- `src/config/features.ts`: `STORE_REVIEW_PLATFORMS: readonly string[] = ['ios']`. Android 정식 출시 후 `'android'`를 추가하는 스위치라고 주석. 웹은 항상 제외.
- 신규 `src/lib/storeReviewLink.ts`: `storeReviewUrl(os): string | null`(순수), `openStoreReview(): Promise<boolean>`.
  - iOS URL: `https://apps.apple.com/app/id6843891942?action=write-review` (ID 근거: `eas.json` ascAppId = 1.0.6 브랜치 `updateNotice.ts`). 허용 목록 밖·웹은 null. Android URL은 상수로 준비: `https://play.google.com/store/apps/details?id=com.yksoon.gatjidolbom`.
  - `Linking.openURL`을 try/catch로 감싸 성공 true, 실패 false. `canOpenURL`은 쓰지 않는다.
- `src/app/(tabs)/settings.tsx` '약관 및 정책' 카드의 '소개' 행 바로 아래: URL이 있을 때만 기존 `linkRow` 스타일 행(testID `link-review`, accessibilityRole `link`). 실패 시 행 아래에 `Soft` 안내(testID `review-error`), 다시 누르면 지운다.
- i18n `settings.rateApp` / `settings.rateFailed` (ko·en·ja·es):
  - ko "별점 남기기" / "스토어를 열지 못했어요. 잠시 후 다시 시도해 주세요."
  - en "Rate the app" / "Could not open the store. Please try again in a moment."
  - ja "アプリを評価する" / "ストアを開けませんでした。しばらくしてからもう一度お試しください。"
  - es "Valorar la app" / "No se pudo abrir la tienda. Inténtalo de nuevo en un momento."
- 테스트: iOS 노출·정확한 URL 호출, Android·웹 숨김, 열기 실패 시 안내, 4개 언어 키. `package.json`·`app.json`·네이티브 변경 금지.

## [DEV] 단계 B (feature/store-review)
- 별도 worktree `/projects/gatjidolbom-app-review`에서 작업하고 node_modules도 따로 설치한다(main과 공유·심볼릭 링크 금지). `npx expo install expo-store-review`(SDK 58 번들 기준 ~58.0.3). `version`·epoch·`app.json`은 그대로 둔다.
- 신규 `src/native/storeReview.native.ts` + 웹 스텁 `storeReview.ts`: `requestStoreReview(): Promise<boolean>`. 정적 import 금지. `requireOptionalNativeModule`(expo)로 모듈 존재를 먼저 확인(이름은 설치된 패키지 소스에서 확인)하고 있을 때만 지연 require → `isAvailableAsync()` → `requestReview()`. 없음·예외·미지원은 false. 스토어 URL로 대체 이동하지 않는다.
- 신규 `src/domain/reviewPrompt.ts`(순수): `reconcileDays(days, today, hasOwnToday)` = 오늘 키만 추가/제거, 중복 제거, 최근 10개 유지. `shouldRequestReview({days, today, now, appVersion, lastRequestedAt, lastRequestedVersion, blocked})` = 오늘 포함 서로 다른 날 3일 이상 && 버전 있음 && 마지막 요청 버전과 다름 && 요청 이력 없음 또는 120일 이상 경과 && !blocked.
- 신규 `src/lib/reviewPrompt.ts`: AsyncStorage `gatjidolbom.storeReview.v1` = `{userId, days, lastRequestedAt, lastRequestedVersion}`. 쓰기는 직렬화. 다른 계정이면 days만 초기화하고 요청 이력은 기기 기준으로 유지. 탈퇴 성공 시 userId·days 삭제. 읽기·쓰기 실패나 손상된 값이면 요청하지 않는다.
- 날짜 집계: 오늘 탭에서 오늘 로그가 `ready`일 때 `actor_user_id === currentUserId`이고 `dateKey(checked_at) === 오늘`인 로그 유무로 `reconcileDays`. 날짜 경계는 `src/domain/kst.ts`의 `dateKey`(공간 시간대). 따라서 빠른 기록·알림 완료도 그날 앱에서 로그가 보이면 집계되고, 배우자 기록과 '함께' 참여만 한 날은 제외되며, 오늘 기록을 모두 되돌리면 오늘은 빠진다. 배포 전 과거 기록은 소급하지 않는다.
- 요청 시점: `src/app/(tabs)/index.tsx` `CheckinCard.onCheck`의 `checkIn` 성공 분기에서만 예약한다. 마운트·로그 갱신·Realtime·빠른 기록·`quickDone`에서는 예약하지 않는다.
  - DonePulse(1300ms+페이드)가 사라진 뒤인 완료 2000ms 후 1회 실행. 직전에 집계를 다시 맞추고 조건을 재판정한다.
  - 대기 중 화면 터치(되돌리기·시트·다른 완료 포함), 탭 이탈, AppState 비활성, 오류, 언마운트면 취소하고 다음 완료 때 다시 판정. 터치 감지는 `Screen` 루트에 선택 prop `onTouchStart`를 추가해 스크롤·버튼 동작을 가로채지 않는다.
  - `blocked`: 최근 60초 안에 오류(`useApp.error`, `checkIn` 실패), 광고 동의 폼 종료(`useAdConsent`), 구매·복원 종료(`useIap`)가 있었거나 진행 중. 온보딩·로그인 화면에는 호출 코드가 없다.
  - 중복 실행을 막고, 네이티브 사용 가능 확인 후 `lastRequested*`를 **먼저 저장**한 다음 요청한다. OS가 표시 여부를 알려 주지 않으므로 '요청 1회'로 센다.
- 플랫폼은 A의 `STORE_REVIEW_PLATFORMS`를 함께 사용(현재 iOS만). 버전은 `Application.nativeApplicationVersion`, null이면 요청 안 함.
- 자체 별점 팝업·만족도 사전 질문·보상·유도 문구 금지. 새 i18n 없음.
- 테스트: 2일/3일/비연속 3일/같은 날 여러 번, 119일/120일, 같은 버전/새 버전, 되돌리기, 계정 변경, 저장 실패, 모듈 없음, 터치·이탈 취소, `checkIn` 실패·알림 완료 시 미요청.

## [QA] Acceptance Criteria (단계별로 각각 실행)
1. 필수 스위트 전부 통과: `npx tsc --noEmit`, `npx expo lint`, `npm test`, `npx expo export --platform web`.
2. **A 완료 조건:** fingerprint iOS 61485f07 / Android 6ad8ff7c 불변, 의존성·`app.json` diff 없음, 위 A 테스트 통과, 설정의 기존 링크·버전 길게 누르기 회귀 없음. 통과 후 OTA, 실기기에서 리뷰 작성 화면이 열리는지 사용자 확인.
3. **B 완료 조건:** 위 B 테스트 통과, 완료 햅틱·DonePulse·되돌리기 회귀 없음, 새 fingerprint가 iOS·Android 모두 기존과 다름을 기록, 버전 1.1.0 유지, 로컬 커밋만 존재하고 main·원격에 B 변경 없음. TestFlight에서는 공식 팝업이 뜨지 않으므로 실제 표시는 개발 빌드나 출시본에서 확인.
