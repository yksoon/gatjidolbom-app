# SPEC — 1.0.2 릴리스 (iOS App Store + Google Play 심사 제출) (2026-12-10)

## Goal & Release Type
1.0.2 네이티브 빌드: (a) 새로고침 햅틱+앱 아이콘 뱃지 (b) 설정 버전 표기(expo-application)·개발용 정보 숨김 (c) 스토어 이미지 v3 교체 후 양 스토어 심사 제출.
[배포 유형: Native-Build] — expo-haptics·expo-application 신규 → fingerprint 변경, OTA 불가. app.json `version` 1.0.1→1.0.2(빌드 번호는 eas.json remote+autoIncrement). Expo 코어 패치 업그레이드 범위 밖. DB·Edge 변경 없음. 원격 단계는 사용자 승인 완료.

## [완료] 햅틱·뱃지 — 구현·QA PASS 완료, 미커밋 (재작업 금지)
- src/native/haptics(.native).ts, src/native/badge(.native).ts, src/domain/badge.ts, src/lib/appBadge.ts, ui.tsx·_layout.tsx·useAuth.ts·jest.setup.ts, 테스트 3종(339 통과). 아래 신규 작업과 함께 한 커밋으로 묶는다.

## [DEV] Tasks (gatjidolbom-dev) — 1단계: 코드
- 작업 전 `graphify query "getAppVersionLabel formatAppVersion otaInfo"`, `graphify explain "useAdStatus"`, `graphify path "SettingsScreen" "otaInfo"`로 관련 코드를 먼저 찾고 그래프가 가리킨 파일만 열 것. 수정 후 `graphify update .`.
- 설치 `npx expo install expo-application`(config plugin 없음, app.json plugins 불변). app.json `expo.version` "1.0.2"만 수정.
- 신규1 `src/utils/appVersion.ts`: `getAppVersionLabel()`에서 `Platform.OS !== 'web'`이면 `Application.nativeApplicationVersion`/`nativeBuildVersion`, 웹·null이면 `Constants.expoConfig?.version` 대체(try/catch 유지). `formatAppVersion` 출력 변경: 네이티브 `같이돌봄 v1.0.2 (빌드 17)`, 빌드 없음 `같이돌봄 v1.0.2`, 버전 없음 `같이돌봄`, 웹 `웹 미리보기 · 같이돌봄 v1.0.2`(기존 유지). jest.setup.ts에 expo-application mock 추가, appVersion.test.ts 갱신.
- 신규2 `src/app/(tabs)/settings.tsx` 225~233행: `<Soft>채널…런타임…업데이트…</Soft>`(228)·`<Soft>{formatAdStatus(...)}</Soft>`(229) 두 줄 삭제(__DEV__ 포함 모든 빌드에서 숨김). 남김: `app-version` 한 줄(항상) + `ota ?` 조건의 '업데이트 확인' 버튼·otaMsg. `useAdStatus`/`formatAdStatus` import가 미사용이 되면 settings에서 제거(모듈 자체는 유지).
- 로그 이전 `src/lib/diagnostics.ts`(신규): `export function buildDiagnosticsLine(info): string` 순수 함수 = `[diag] 같이돌봄 v1.0.2 (17) channel=production runtime=9c0a8849 update=01a25d60|embedded`. `logAppDiagnostics()` = `console.warn(buildDiagnosticsLine(...))`(기존 `[ads]` 로그와 같은 방식, 릴리스 기기 로그에서 확인), otaInfo()가 null(웹·개발)이면 runtime 등은 `-`. 호출: `_layout.tsx` 부팅 1회(useEffect, 의존성 없음) + settings `checkUpdate` 결과 직후 1회. 광고 상태는 `useAdStatus`가 상태 변화 시 `[ads] status=${formatAdStatus(s, showAds)}` 1회 로그(동일 값 중복 금지). 예외는 모두 삼키고 UI 무영향.
- 테스트(신규): diagnostics.test.ts(값 있음/null 대체/embedded), appVersion.test.ts(네이티브 빌드 표기·웹 대체·빈값), settings 렌더 시 '채널'·'광고:' 텍스트 부재.
- 완료 조건: `npx tsc --noEmit`·`npx expo lint`·`npm test`·`npx expo export --platform web --output-dir /tmp/gdb-web`(후 삭제) 전부 통과, `npx expo-updates fingerprint:generate --platform ios/android` 해시 기록(변경이 정상).

## [DEV] Tasks — 2단계: 원격(QA PASS·한글 커밋 후, 사용자 승인 완료)
- iOS(NAS 전용, credentialsSource local, 루트 credentials.json·gdb-dist.p12·gdb.mobileprovision 존재 확인): `eas build --platform ios --profile production --non-interactive` → eas.json submit.production.ios에 `ascApiKeyPath=/root/.persist/secrets/AuthKey_6WMS7RQ29P.p8`, `ascApiKeyId=6WMS7RQ29P`, `ascApiKeyIssuerId=<.issuer 파일값, 출력 금지>`를 임시 추가 → `eas submit -p ios --profile production --latest --non-interactive` → `git checkout eas.json`(metadataPath 줄 유지 확인).
- ASC(API, ascAppId 6843891942): appStoreVersions 조회 → 1.0.2 생성(미제출 1.0.1 PREPARE_FOR_SUBMISSION이 있으면 versionString을 1.0.2로 변경) → 처리 완료(VALID) 빌드 연결 → ko 로컬라이제이션 `whatsNew` = DOCS 문안 → 스크린샷 세트 조회 후 APP_IPHONE_67 기존 이미지 삭제·v3 01~05 순서 업로드(업로드 전 1290x2796 확인, 불일치면 중단·보고). 다른 크기 세트(APP_IPHONE_69/65 등)가 있으면 목록 보고 후 삭제해 67로 통일(69가 남으면 구 이미지가 우선 노출). 수출 규정은 기존 '암호화 없음' 유지 확인 → 심사 제출(reviewSubmissions).
- 심사 정보 재사용: App Review 연락처·데모 계정·심사 노트는 이전 버전 값이 이월됨 → 그대로 사용. 제출 전 `/root/.persist/secrets/gatjidolbom-review-account.txt` 계정으로 웹 프리뷰 로그인 1회 확인(값 출력 금지). 개인정보 라벨 변경 불필요.
- Android: `eas build --platform android --profile production --non-interactive`(AAB, versionCode 원격 자동 증가). 막힘: `/root/.persist/secrets/`에 Play 서비스 계정 JSON 없음·이전 Play 제출 기록 없음 → `eas submit -p android` 불가. AAB URL을 보고하고 사용자가 Play Console에서 수동 업로드(eas.json 설정은 internal/draft — 프로덕션 심사는 Console에서 트랙 승격), 출시 노트 ko 입력. 서비스 계정 키가 제공되면 그때 eas submit 사용.
- 제출 후 `git push origin main`, PROGRESS.md에 빌드 번호·런타임 해시·ASC/Play 상태 기록.

## [DESIGN] Tasks
- 호출 불필요(신규 레이아웃 없음). 체크 포인트: 약관 카드 하단은 버전 한 줄+'업데이트 확인' 버튼만, Soft 토큰 유지(하드코딩 색 금지), 배너 영역·간격 불변, 뱃지는 숫자만(경쟁·재촉 문구 없음).

## [DOCS] Tasks (gatjidolbom-docs) — DEV 1단계와 병렬
- 개인정보 수집 항목 변동 없음 → "개인정보처리방침 갱신 필요" 아님. ASC 개인정보 라벨·Play 데이터 보안 불변(버전은 기기 로컬 조회, 뱃지 로컬 계산). VIBRATE(expo-haptics)는 일반 권한(런타임 요청 없음) → Play 민감 권한 신고·데이터 보안 영향 없음.
- `store/ios/store.config.json`: info.ko `version`(5행) 1.0.0→1.0.2, `releaseNotes`(51행) 교체. 문안 초안(iOS·Play 공용, 과장·경쟁 표현 금지):
  "· 자정이 지나거나 앱으로 돌아오면 오늘 할 일을 자동으로 새로 불러와요 / · 화면을 아래로 당겨 새로고침할 수 있고, 가벼운 진동으로 알려 드려요(iPhone) / · 알림을 허용하면 오늘 남은 돌봄 수를 앱 아이콘에 표시해요 / · 설정 화면 하단을 간결하게 정리하고 앱 버전과 빌드 번호를 함께 보여 드려요"
- 스토어 이미지 판별: v3 = `/projects/store-art-drafts/gatjidolbom/v3/01~05.png`(합성 소개 이미지 5장). 저장소 `store/ios/screenshots/ko/IMG_7253~7256.PNG`는 4장 원본 캡처로 v3와 다름(교체 대상 아님, 정리는 별도). 5번 장 실기기 알림 캡처 교체는 이번에 하지 않음.

## [QA] Acceptance Criteria (gatjidolbom-qa)
1. tsc·expo lint·npm test(339+신규 전부 통과)·expo export web 통과, 웹 번들에서 버전 줄 `웹 미리보기 · 같이돌봄 v1.0.2` 표시·expo-application 호출 예외 없음.
2. 설정 화면에 '채널'·'런타임'·'업데이트 01…'·'광고:' 텍스트가 어떤 빌드에서도 없음, `app-version`과 (릴리스 네이티브) '업데이트 확인' 버튼은 존재. `[diag]` 로그가 부팅 1회·업데이트 확인 후 1회만 출력.
3. 회귀: 햅틱·뱃지 테스트 유지, 자동/당겨서 새로고침 동작·배너 위치 불변, 금지사항 스캔(NSUserTrackingUsageDescription·하드코딩 색 없음), app.json version 1.0.2·plugins 불변, fingerprint 변경 확인(OTA 불가 표기).
