# 같이돌봄 (gatjidolbom-app)

부부 공동육아 일정 공유·돌봄 기록 앱. Expo SDK 58 + Expo Router(src/app) + Zustand + Supabase.

## 작업 시작 규칙 (필수 — graphify 먼저)
- **모든 작업(버그 수정·기능·리팩터·조사)은 파일을 열거나 grep 하기 전에 graphify로 먼저 관련 코드를 찾는다.**
  1. `graphify query "<코드 식별자·키워드>"` — 관련 파일·심볼·위치 파악 (한글보다 함수·컴포넌트 이름이 잘 맞는다. 결과가 잘리면 `--budget N`)
  2. 필요하면 `graphify explain "<심볼>"`(연결 관계), `graphify path "<A>" "<B>"`(호출 경로)
  3. 그래프가 알려준 파일·줄만 Read로 연다. 그래프에 없거나 부족할 때만 grep/전체 탐색.
- `graphify-out/graph.json`이 없거나 오래됐으면 먼저 `graphify update .`(AST 전용, 로컬·무료)로 갱신한다.
- 코드 수정 후에도 `graphify update .`로 그래프를 최신화한다(커밋 시 git 훅이 자동 갱신도 함).
- 하위 에이전트에게 코드 탐색을 맡길 때도 이 규칙을 프롬프트에 넣는다. 상세 운영은 아래 'graphify' 섹션.

## 식별자 (변경 금지)
앱 `같이돌봄` · `com.yksoon.gatjidolbom` · 위젯 `com.yksoon.gatjidolbom.widget` · App Group `group.com.yksoon.gatjidolbom` · Team `JJ2PDB3Q6S`

## UX 규칙
- 메인 탭 이름·순서는 **오늘 · 할 일 · 돌봄 기록 · 설정**으로 고정(하단 탭·레일·분할 모두 동일). '캘린더'는 탭 이름에서 사라지고 '할 일'이 그 자리를 잇는다(`src/app/(tabs)/` 라우트 명칭과 무관하게 화면 표기는 '할 일').
- 모든 메인 탭(오늘·할 일·돌봄 기록·설정) 최하단(탭바 바로 위)에 배너 1개, free만. 체크인 버튼과 인접 금지: `Screen banner`가 스크롤 영역 밖에 두고(구분선+여백, 스크롤 콘텐츠 하단 여백 56) 로드 전/실패/키보드 표시 땐 높이 0. 로그인·웰컴·온보딩·바텀시트에는 넣지 않는다. 웹은 숨김. 네이티브 `BannerAdSlot.native.tsx` / 웹 `BannerAdSlot.tsx`.
- 광고 설정은 `src/config/ads.ts`(배너 unit ID 실제값 기본 고정, EXPO_PUBLIC_ADMOB_BANNER_IOS/ANDROID로 덮어쓰기 가능, __DEV__/Jest는 항상 Google 테스트 ID) + app.json 플러그인 옵션(실제 App ID). 광고 요청 옵션은 `{}`(맞춤형 허용, UMP 동의 따름, ATT 미사용), SKAdNetworkItems는 Google 권장 50개 전체(app.json).
- 화면 크기·방향은 항상 `useWindowDimensions()`로 반응형으로 읽고(`Dimensions.get` 초기 1회 읽기 금지), 방향·분할은 창 크기 기준(`layoutModeFor`, 방향값 금지): 비율<1.6 또는 짧은 변≥600이면 회전 허용(그 외 `PORTRAIT_UP` 잠금, `orientationPolicy`), 오른쪽 상태 열(insets) 기기는 레일 탭·배너는 콘텐츠 최하단(레일 금지), 폭≥900 가로 창은 `Screen aside`로 1:1 두 열 분할(최대 1200, 거터 24 = Duo 힌지 위치, 열 안 배너 금지). 콘텐츠 폭 상한은 `src/theme/layout.ts`의 `CONTENT_MAX_WIDTH`(640).
- 돌봄 기록(1.1.0~, 탭 이름 '돌봄 기록', `src/app/(tabs)/records.tsx`): 기여도·가중치 시스템은 제거됨. 사람별 비교 수치(개수·비율·순위·막대·색 면적) 금지, 날짜별 완료 목록과 합계("오늘 함께 N개 해냈어요")만 보인다. 순위/우승/경쟁 표현 금지.
- 돌봄 기록 데이터: 날짜 단위 지연 로딩. 오늘 + 보고 있는 날짜 + 직전 날만 `ensureLogDays`로 조회하고, 날짜 범위는 `checkin_logs`의 `gte/lt(checked_at)`(공간 시간대 자정 기준). 무료 플랜은 최근 30일까지(`src/utils/plan.ts`의 `historyStartKey`). 미래 날짜·시작일 이전 이동 불가.
- 돌봄 기록 달력(날짜 고르기): 기록이 있는 날에만 점을 찍는다. 펼칠 때 그 달을 **월 단위로 1회만** 조회(`checked_at`만 select)하고, 다시 펼치거나 탭을 오가도 같은 달은 재조회하지 않는다. 다른 기기에서 완료된 기록은 Realtime으로 점과 목록에 반영한다. 미래·무료 플랜 30일 이전 날짜는 선택 불가(`historyStartKey` 기준).
- 할 일 탭(1.1.0~, 구 '캘린더'): 반복 일정·다가오는 날짜 지정 일정·쉬는 중(일시정지) 일정으로 분류한다. 지난 one_off 일정은 목록에 보이지 않는다. 추가·수정·삭제·쉬기만 가능하고 **완료 표시는 두지 않는다**(완료 체크는 오늘 탭). 돌봄 기록 달력의 logs·`ensureLogDays`는 사용하지 않는다.
- 오늘 탭 뱃지: **시작 시각이 지났는데(정각 포함) 아직 아무도 완료하지 않은** 오늘 일정 수(1~99, 0이면 숨김; 시작 전 일정은 제외라 "지금 챙길 돌봄 (N)" 전체 수와 다를 수 있음, `src/domain/badge.ts` `badgeCount`), 탭바·레일·분할 pill 공통. 설정 알림 토글로 끄면 숨김. 앱 아이콘 뱃지와 숫자 일치, 오늘 로그가 'ready'가 아니면 0.
- 플랜 판정은 `src/utils/plan.ts` 한 곳.
- ATT 미사용: NSUserTrackingUsageDescription 금지. Edge-to-Edge: StatusBar/NavigationBar 색 강제 금지.

## 부팅 흐름 (JS·에셋만, 네이티브 변경 없음)
네이티브 스플래시(아이콘+크림, 변경 금지) -> `BootSplash`(JS, RN Animated; 첫 실행 약 1.5초 머리->하트 팔->아이 튀어오름->카피, 재방문·웹·동작 줄이기는 0.6초 페이드) + 병렬로 `useAuth.bootstrap()`.
- 분기(`src/lib/bootRoute.ts`, `routeGuard.ts`): 세션+공간 -> 오늘 탭 / 세션+공간없음 -> /onboarding / 세션없음+웰컴미열람 -> /welcome / 웰컴열람 -> /login. 웰컴 플래그 `gatjidolbom.welcome.v1`.
- 잔여 세션 방지: 로컬 세션이 있어도 `auth.getUser()`로 서버 확인(8초 타임아웃). `judgeSessionError`(`src/lib/sessionCheck.ts`)가 signOut(user_not_found/401/bad_jwt/refresh 실패) | retry(오프라인·5xx·JWT 만료 직후: 로컬 세션으로 진입, 앱 복귀/online 때 재검증) | keep 판정. signOut이면 `signOut({scope:'local'})`+카카오 SDK+위젯 상태+Zustand 정리. 실행 중에는 onAuthStateChange(SIGNED_OUT/세션 소멸)와 저장소·RPC 오류(`reportApiError`)로 같은 정리.
- 데모 진입 경로 없음(LocalMock은 테스트·개발용). 부팅 시 예전 데모 플래그 해제. 이메일 로그인은 '이메일로 계속하기' 링크(심사용 계정 경로 유지).
- OTA 호환: 이 흐름은 새 네이티브 패키지·app.json 변경이 없어 fingerprint 불변이어야 한다(`npx expo-updates fingerprint:generate --platform ios`).

## 테마 (라이트/다크)
- **색·그림자·키보드 모양은 반드시 `useTheme()` 토큰으로만 쓴다. 하드코딩(#fff, 'white', rgba 등) 금지.** 스타일은 모듈 최상위 `makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create(...)` + 컴포넌트에서 `useThemedStyles(makeStyles)`. 예외는 브랜드 색 고정물(`ProviderIcon`/`auth/providers`의 로그인 버튼, `BrandMark`)뿐이다(Apple 버튼은 다크에서 흰 배경 허용: `providerBrandFor`).
- 팔레트는 `src/theme/palettes.ts`(light/dark는 같은 키, 테스트로 검증). 새 색이 필요하면 두 팔레트에 함께 추가한다. 버튼 위 글자는 `onPrimary`/`onCoral`/`onPastel`, 막은 `scrim`.
- 다크 원칙: 따뜻한 차콜·브라운 바탕(#17130F 계열) + 크림 글자, 밝힌 세이지(primary)·산호. **차가운 회색·남색 금지, 순수 검정/흰색 금지.** 본문·버튼 글자 대비 4.5:1 이상(`theme.test.tsx`가 계산). 그림자는 다크에서 없애고 테두리(border)로 경계를 만든다.
- 다크 색감(빌드 12~): ① 표면 단계 bg(#17130F) < card(#2A231D) < cardWarm(#352C24), 탭바=card+상단 border. ② 축하·하이라이트·카테고리 칩·'다음 순서'는 허니 `accent/accentSoft/accentLine/onAccent/accentText`(라이트에도 대응값 있음). ③ 완료 상태는 선명한 세이지 틴트 `sageSoft` + `sageLine` 테두리, 체크 원은 primary. 구성원 토글 선택색은 pastel(구성원 색).
- 선택: 설정 탭 `ThemeCard`(시스템/라이트/다크), 기기 AsyncStorage `gatjidolbom.theme.v1`에만 저장(서버 저장 없음). 상태바는 글자색(style)만 테마에 맞추고 배경은 강제하지 않는다(Edge-to-Edge). BootSplash는 네이티브 스플래시(크림)에서 시작해 저장된 테마가 다크면 배경을 부드럽게 전환한다.
- app.json `userInterfaceStyle`은 `automatic`(빌드 11부터 시스템 연동). 네이티브에서도 '시스템' 선택지가 보이고, 저장값이 없으면 '시스템'이다. 기본값은 저장하지 않고 사용자가 명시적으로 고른 값만 `gatjidolbom.theme.v1`에 저장한다. 상태바·키보드·BootSplash는 `useTheme()`(useColorScheme 반영)을 따른다.

## 데이터
- Repository 인터페이스: Supabase(환경변수 있을 때) / LocalMock(폴백). service_role 키 금지.
- 스키마는 supabase/migrations/ 로만 변경. 모든 테이블 RLS.
- 수집 항목 변경 시 보고에 "개인정보처리방침 갱신 필요" 명시.

## 검증 (수정 후 항상 실행 — 필수)
- **코드·설정을 수정하면 크기와 상관없이 매번 아래 검증을 실행하고, 전부 통과한 뒤에만 완료 보고·커밋·push·OTA를 한다.** 실패하면 고친 뒤 다시 실행한다. 실패한 채로 넘어가지 않는다.
  1. `npx tsc --noEmit`
  2. `npx expo lint`
  3. `npm test` (동작을 바꾼 경우 그 동작의 테스트도 추가하거나 수정한다)
  4. `npx expo export --platform web --output-dir /tmp/...` (확인 후 임시 폴더 삭제)
  5. SQL(마이그레이션)을 바꿨으면 `npm run verify:sql`
  6. OTA 대상이면 `npx expo-updates fingerprint:generate --platform ios`의 최상위 `hash`가 현재 production 런타임과 같은지 확인한다.
- 문서(.md)만 바꾼 경우에는 생략할 수 있다.
- 보고에는 각 검증의 결과(통과 여부, 테스트 수)를 반드시 넣는다.

## 인증/동기화
- 로그인: `src/app/login.tsx`, 공간: `src/app/onboarding.tsx`, 가드: `src/lib/routeGuard.ts`. 데모(LocalMock)와 Supabase 모드 공존. 상세·원격 적용 순서는 README.
- 0003 SQL 은 `npm run verify:sql` (PGlite)로 로컬 검증. 원격 적용은 사용자 승인 후에만.

## 인프라 (비밀값은 적지 않는다 — 위치·이름만)
- Supabase project ref `accsckywjupwnustjtoc`. 마이그레이션 0001~0008 원격 적용 완료 (0004 = user_profiles.auth_provider, 0005 = 카카오 가상 이메일 판별, 0006 = keepalive_ping — 2026-12-07 SQL Editor로 수동 적용, CLI 이력(schema_migrations) 미확인이라 `db push` 전 `migration list` 확인 필수). seed.sql은 원격 미적용(로컬 전용). 0007(푸시)도 Management API로 적용(상세는 아래 푸시 알림 섹션).
- Edge Function `naver-auth`·`kakao-auth` 둘 다 배포됨. 공용 로직 `_shared/session.ts`: `admin.createUser(email_confirm: true)` → (이미 있으면 `isEmailExistsError`로 통과) → `generateLink(magiclink)` → `verifyOtp`로 세션 발급. createUser를 먼저 하지 않으면 첫 로그인 때 미확인 사용자가 생겨 "세션을 만들지 못했어요"가 난다.
- **두 함수 모두 `verify_jwt = false`** (`supabase/config.toml`). naver-auth는 네이버 302 리다이렉트라 Authorization 헤더가 없고, kakao-auth는 새 Publishable 키(`sb_publishable_`)가 JWT가 아니라 게이트웨이 검증을 통과 못 함. 대신 함수 내부 검증: 네이버는 state(CSRF 난수 n)·redirect 허용목록(`isAllowedRedirect`: 앱 스킴 `gatjidolbom://auth/callback`, 사설망/Tailscale http, `APP_REDIRECT_ORIGINS`), 카카오는 `access_token_info`로 app_id 1682834 확인.
- 배포 명령: `npx supabase functions deploy <name> --no-verify-jwt --use-api --yes` (원격 변경은 사용자 승인 후).
- 시크릿 `NAVER_CLIENT_ID`/`NAVER_CLIENT_SECRET`/`APP_REDIRECT_ORIGINS`(현재 `http://sa6400.tail444962.ts.net:8081,https://sa6400.tail444962.ts.net`)는 Supabase에만 저장. 출시 시 `https://yksoon.github.io` 등 실제 origin 추가 필요.
- **API 키 구성 (2026-12-08):** legacy JWT 키(anon·service_role)는 **비활성화**했다(`PUT /v1/projects/{ref}/api-keys/legacy?enabled=false`; 되돌리려면 `enabled=true`). 클라이언트·keepalive 스크립트는 publishable(`sb_publishable_`, apikey 헤더만), 서버는 secret key `server_rotated_20261208`. Edge Function은 자동 주입되는 `SUPABASE_SECRET_KEYS`/`SUPABASE_PUBLISHABLE_KEYS`(JSON 사전)를 `_shared/keys.ts`로 읽고 없으면 legacy env 로 폴백한다. pg_cron·Vault 는 `x-notify-secret` 방식이라 키 무관.
- 오류 조사: Management API analytics `/logs`(source `logs`/`function_logs`)로 Auth·함수 로그 확인 (예: 카카오 422 `provider_email_needs_verification` 원인 추적). `mailer_autoconfirm`은 계정 선점 위험으로 켜지 않는다.

## 소셜 로그인 현황
- Apple: iOS 네이티브 `signInWithIdToken` (Supabase client_id=com.yksoon.gatjidolbom). 웹 Apple은 Services ID 없어 비활성.
- 카카오: 비즈 앱 전환, 이메일 필수 동의. **iOS/Android 네이티브는 카카오 SDK**(`@react-native-seoul/kakao-login`, 카카오톡 앱 로그인 우선·미설치 시 카카오계정) → accessToken → Edge Function `kakao-auth`(app_id 1682834 검증·가상 이메일 `kakao_<id>@kakao.gatjidolbom.invalid`) → `setSession` (id_token 에 email_verified 가 없어 signInWithIdToken 은 422) (`src/auth/kakaoNative.ts`, 분기 `platformSignIn.ts`). nonce: 카카오에는 SHA-256 hex, Supabase에는 원문. 웹은 기존 Supabase OAuth 유지(scope account_email profile_image profile_nickname → 프로필 사진 동의항목 필요). 앱 ID 1682834, 네이티브 앱 키는 공개값으로 app.json 플러그인에 고정.
  - iOS 보정: SDK 58 템플릿은 scene 기반이라 라이브러리 플러그인이 AppDelegate URL 핸들러를 못 넣음 → `plugins/withKakaoOpenUrl.js`가 `application(_:open:options:)` override 주입.
  - Supabase 필요 설정: Auth > Providers > Kakao Client ID 를 `<REST API 키>,<네이티브 앱 키>` 쉼표 구분으로(id_token aud 검증용, 두 키 모두 허용).
  - 카카오 콘솔 필수: OpenID Connect 활성화, 네이티브 앱 키에 iOS 번들 ID `com.yksoon.gatjidolbom` 등록, Android 패키지 `com.yksoon.gatjidolbom` + 키 해시(EAS 서명 인증서 SHA-1 → base64) 등록, 카카오 로그인 활성화·동의항목(이메일 필수).
- 네이버: Edge Function 경유, 가상 이메일 `naver_<id>@naver.gatjidolbom.invalid` 사용(네이버 이메일 동의와 무관하게 설정 화면엔 '이메일 비공개'로 표시됨). 일반 사용자 로그인 동작 확인(2026-12-12, 사용자 확인). PC 웹 서비스 URL은 현재 `http://sa6400.tail444962.ts.net:8081`(Referer 불일치 시 '등록되지 않은 사이트').
- 실기기 확인: Apple·카카오(네이티브)·네이버·Google 4종 모두 TestFlight에서 정상 동작 확인(2026-12-07).
- Google: 일반 사용자 로그인 동작 확인(2026-12-12, 사용자 확인).
- 버튼 활성화: `EXPO_PUBLIC_AUTH_<KAKAO|NAVER|GOOGLE>_ENABLED` + `EXPO_PUBLIC_NAVER_CLIENT_ID` (.env 및 EAS env preview/production에 등록됨).

## 웹 프리뷰
- claude-dev 8081. 접속은 반드시 `http://sa6400.tail444962.ts.net:8081` (Supabase 앞단 Cloudflare WAF가 redirect_to의 100.x IP를 403 차단).
- 재시작: `node preview-server.mjs` 프로세스 kill 후 `setsid nohup npm run preview:web`.

## iOS 빌드·배포
- eas.json production `credentialsSource: local` — 루트 `credentials.json`·`gdb-dist.p12`·`gdb.mobileprovision` (gitignore). 배포 인증서 HFR9T786N6 (약 1년 후 갱신). 백업: `/root/.persist/secrets/gatjidolbom-ios-cert/`.
- 프로비저닝 프로필은 capability 변경 시 INVALID → ASC API로 재생성·교체.
- ASC API 키 Key ID `6WMS7RQ29P` (Issuer·.p8는 `/root/.persist/secrets/`, 커밋 금지). ascAppId `6843891942`, TestFlight 내부 그룹 'Team (Expo)'.
- 내부 테스터: 아내 계정(역할 MARKETING, 같이돌봄만 접근) — 'Team (Expo)' 그룹 추가 완료(2026-12-07, 그룹은 hasAccessToAllBuilds=true).
- ASC API Issuer ID는 /root/.persist/secrets/asc-api-6WMS7RQ29P.issuer 에 있다(값은 적지 않는다).
- App Group은 Apple 미등록 → entitlements 보류 (위젯 도입 시 등록).
- (2026-12-07) App ID `com.yksoon.gatjidolbom`(ASC id Y2RF67HTYY)에 Push Notifications capability 활성화(ASC API). 프로비저닝 프로필 재생성: 새 App Store 프로필 `gatjidolbom-push-20261207`(ID 8XC6UXAJJ3, 만료 2027-12-07, 인증서 HFR9T786N6)로 루트 `gdb.mobileprovision` 교체, `aps-environment`=production. 이전 파일은 `/root/.persist/secrets/gatjidolbom-ios-cert/gdb.mobileprovision.bak-20261207` 백업, INVALID 이던 옛 프로필 X4JSQPM227 은 ASC 에서 삭제. `credentialsSource: local` 유지.
- APNs 키 Key ID `4GGQ9YGX68`(Team JJ2PDB3Q6S, Sandbox & Production, Team Scoped), 파일 `/root/.persist/secrets/AuthKey_4GGQ9YGX68.p8`(커밋 금지).

## OTA 업데이트 (expo-updates)
- app.json: `runtimeVersion: {policy: "fingerprint"}`, `updates.url`(프로젝트 34647621-...). 네이티브 변경(패키지·플러그인·app.json 네이티브 필드)이 있으면 fingerprint가 바뀌어 새 런타임이 되므로, 호환되지 않는 빌드에 OTA가 내려가지 않는다.
- 채널: development / preview / production (eas.json 프로필과 동일).
- JS·에셋만 변경 → OTA: `eas update --channel production --environment production --message "<한글 요약>" --non-interactive` (eas update는 --non-interactive와 --environment 필수).
- **런타임 epoch (`fingerprint.config.js` extraSources):** fingerprint 해시에 epoch 값을 섞어 스토어 계열을 일부러 나눌 때만 올린다. 평소 JS 변경으로는 올리지 않는다. 값: 1.0.6 = epoch 없음(기존 해시 유지), 1.1.0 = epoch 1.1(1.0.x 바이너리와 런타임을 분리). 새 계열을 나눌 때만 epoch를 올리고 그 사실을 이 섹션과 PROGRESS에 기록한다. (주의: 이 파일은 구현 전 문서 기준이다. 실제 파일 생성·해시 확인은 DEV 작업.)
- **1.0.6 안내 OTA 절차:** 1.0.6 사용자 안내 카드(문구는 `docs/welcome-and-notice-copy-1.1.0.md` 2절)는 스토어에서 해당 플랫폼의 1.1.0이 **실제로 공개된 것을 확인한 뒤에만** 보낸다. iOS와 Android는 공개 시점이 다를 수 있으므로 **공개된 플랫폼에만** `--platform`/런타임 기준으로 보내고, 나머지 플랫폼은 공개 후 따로 보낸다. 한 플랫폼이라도 미공개 상태에서 안내를 보내지 않는다.
- **배포 후 push (사용자 지시):** OTA·빌드를 배포(사용자 요청 시)한 뒤에는 이어서 관련 커밋을 `git push origin main` 한다. 순서: 검증 통과 → 커밋 → 배포 → push. 배포를 하지 않은 작업은 기존대로 로컬 커밋까지만.
- 네이티브 변경 → 새 빌드(`eas build`) 후 제출. 새 빌드가 새 런타임이 된다.
- **TestFlight 빌드 10 (2026-12-07)**: 빌드 ID `8dba31f8-9ff8-4eab-a2fa-4fca992f2ea3`, 런타임 `df12fa2dc64365b3160accffbaef3067ad1f817e`, 브랜치 feature/push-ads(푸시·전 탭 배너·AdMob 실제 ID·SKAdNetwork 50개·APNs 프로필), 'Team (Expo)' IN_BETA_TESTING. 빌드 10 런타임 = df12fa2d…, OTA는 feature/push-ads → (merge 후) main 기준. 제출은 eas.json submit 에 ascApiKeyPath/Id/IssuerId 를 임시로 넣고 실행한 뒤 git checkout 으로 되돌림(non-interactive 는 ASC 키 설정 불가).
- **Android 제출**: eas.json submit.production.android에 serviceAccountKeyPath(/root/.persist/secrets/.secrets-play-key.json, 경로만 커밋)·track alpha·releaseStatus completed 설정. `eas submit -p android --id <빌드ID> --profile production --non-interactive` 후 릴리즈 노트·listing·이미지는 Publisher API edits로 설정(eas submit은 노트 미지원). 국가 목록·데이터 보안은 콘솔 수동.
- **iOS 심사 제출 기본값 = 자동 출시(releaseType AFTER_APPROVAL)**: 제출 절차는 `store/ios/release-remote-steps.md` 참고. 사용자가 따로 수동 출시를 요구하지 않는 한 항상 AFTER_APPROVAL.
- **현재 런타임(1.0.3, 심사 중): iOS 빌드 18 = `f9f818647e541c388ec48371e57f1fbfa96afd4e`**(2026-12-10, 빌드 ID `003ced19-706d-4c12-bae0-978b1c339e69`, Xcode 27.1, Duo 레일·분할·회전 정책). Android 1.0.3 AAB versionCode 5 = `a5df39f5…`(Play 수동 업로드). 출시 후 `v1.0.3` 태그 추가, 1.0.2는 회수되어 미출시(N-1 = 1.0.1).
- **현재 런타임(1.0.2): iOS 빌드 17 = `df0e0fd8c3e98d46ccc66768102be4447ea9d72d`**(2026-12-10, 빌드 ID `9ab7f3cb-5e9f-4592-bd3e-9827801eb101`, 햅틱·뱃지·expo-application). main 기준 OTA는 이 런타임으로 간다. 이전 빌드 11 = `38d2174c…`(TestFlight/1.0.1, OTA 대상 아님). Android 1.0.2 production AAB versionCode 4 = `c2f5b487…`.
- **현재 런타임: 빌드 11 = `38d2174c40ab596801ab2042027e30ca665de364`**(2026-12-07, 빌드 ID `a6d7a92c-ac60-4a3d-813b-f2c08832a390`, userInterfaceStyle automatic·다크 모드 포함, 'Team (Expo)' IN_BETA_TESTING). main 기준 OTA는 이 런타임으로 간다. 빌드 10 = `df12fa2d…`은 더 이상 OTA 대상 아님.
- 현재 런타임: iOS TestFlight **빌드 10 = `df12fa2dc643…`**(production 채널, 2026-12-07, 푸시·광고 포함 — main 기준 OTA는 이 런타임으로 간다). 이전 빌드 9 = `4600fe7f6962…`(더 이상 OTA 대상 아님). Android APK는 preview 채널이라 production OTA를 받지 않는다(Android production 런타임 `25f7a3a460ff…`).
- 최근 OTA(2026-12-07, production): 백그라운드 15초 후 Realtime 해제·복귀 재구독 — iOS 그룹 `a2e96c66-b0f8-414c-80f7-40c467ab816d`(런타임 4600fe7f…), Android 그룹 `afdc428e-14f4-43ea-80d8-f3eec15555a3`(런타임 25f7a3a4…). 직전 OTA(2026-12-07): 감성 스플래시·웰컴, 로그인 개편(데모 제거), 삭제 계정 잔여 세션 정리 — iOS 그룹 `c621ec65-d03a-4afe-b8d1-290bbc371c13`. 실기기 확인 대기.
- 앱은 시작 시 확인(ON_LOAD)하고 다음 실행에 적용. 설정 탭에는 '같이돌봄 vX (빌드 N)'과 '업데이트 확인' 버튼만(1.0.2~). 채널·런타임·업데이트 ID·광고 상태는 `[diag]`/`[ads]` 로그로만(`src/lib/diagnostics.ts`). 로직은 `src/utils/ota.ts`.

### 이전 버전 OTA 지원 정책 (2026-12-10 사용자 결정)
- **지원 범위: 현재 스토어 버전(N) + 직전 스토어 버전(N-1).** 그보다 오래된 버전에는 OTA를 보내지 않는다(향후 최소 지원 버전 안내로 처리 예정).
- **새 기능은 N에만.** N-1에는 버그·보안 수정만 백포트한다.
- **같은 번들을 다른 런타임에 보내지 않는다.** runtimeVersion을 수동 지정하거나 fingerprint를 우회해 최신 JS를 옛 바이너리에 보내지 말 것(없는 네이티브 모듈 호출로 실행 즉시 크래시).
- **릴리스 태그:** 스토어 버전마다 `vX.Y.Z` 태그 = 그 런타임 계열에서 마지막으로 OTA로 나간 커밋. 현재 `v1.0.1`(5338022, iOS 9c0a8849 / Android 0bc00c4f), `v1.0.2`(f9886c4, iOS df0e0fd8 / Android c2f5b487). 새 스토어 버전을 낼 때 태그를 추가하고 N-2 이하는 지원 종료.
- **N-1 백포트 절차:** ① N(main)에서 수정·검증·OTA ② `git worktree add /tmp/gdb-v<N-1> -b release/<N-1> v<N-1>` ③ 수정 커밋 cherry-pick(충돌은 최소 수정) ④ 그 worktree에서 검증 4종 전부 + `fingerprint:generate --platform ios/android` 최상위 hash가 N-1 런타임과 **정확히 같은지** 확인(다르면 중단) ⑤ 그 worktree에서 `eas update --channel production --environment production --message "[v<N-1> 백포트] <요약>" --non-interactive` ⑥ `release/<N-1>` push, 태그 `v<N-1>`를 새 커밋으로 이동(`git tag -f` + `git push -f origin v<N-1>`), worktree 제거.
- OTA 보고에는 런타임별(N, N-1) iOS/Android 그룹 ID를 모두 적는다. 백포트하지 않으면 그 이유(신기능이라 N 전용 등)를 적는다.

## 운영 병목 방지 (Supabase 무료 플랜)
- Keep-Alive(7일 비활동 정지 방지): `node scripts/supabase-keepalive.mjs` — `POST /rest/v1/rpc/keepalive_ping`(0006) → 실패 시 `GET /rest/v1/care_spaces?select=id&limit=1` 폴백. .env 의 URL·anon 키만 사용, `logs/keepalive.log`(최근 100줄, 상태코드만, logs/.gitignore 로 제외). **package.json·루트 .gitignore 는 fingerprint 소스라 수정 금지**(그래서 npm 스크립트 없음).
- 스케줄: claude-dev 컨테이너에 cron 없음 → `node scripts/supabase-keepalive.mjs --loop`(48시간마다, PID 파일 `logs/keepalive.pid` 로 중복 방지). 시작 `cd /projects/gatjidolbom-app && setsid nohup node scripts/supabase-keepalive.mjs --loop >/dev/null 2>&1 &`, 중지 `kill $(cat logs/keepalive.pid)`. 컨테이너 재시작 시 사라지므로 DSM 작업 스케줄러(2일마다)에 `docker exec claude-dev node /projects/gatjidolbom-app/scripts/supabase-keepalive.mjs` 등록.
- Realtime 200 동시접속 한도: `src/lib/realtimeLifecycle.ts`. 백그라운드(AppState)/hidden(visibilitychange)/offline 이 15초 넘게 이어지면 채널 해제, 15초 안에 복귀하면 유지. 복귀·online 시 재구독(idempotent) + `resync()` silent refresh 각 1회. 로그아웃·세션 정리로 `live` 가 꺼지면 dispose 로 타이머·채널 모두 정리. `_layout.tsx` `useRealtimeSync` 에서 연결.

## 남은 일(TODO)
- 웹 카카오 OAuth는 iCloud 비공개 릴레이 사용 시 카카오 2단계 인증에서 차단될 수 있음(웹은 제한 안내). 네이티브 카카오 SDK 로그인은 iOS 실기기 확인 완료, Android 실기기는 미확인.
- Expo(EAS Update)를 개인정보처리방침 처리위탁 항목에 추가할지 검토.
- 회원 탈퇴 시 Apple 연결 해제(Sign in with Apple token revoke) — App Store 심사 필수(가이드라인 5.1.1(v)). Apple 로그인 키 Key ID T5V3K7UAXX(.p8는 /root/.persist/secrets/, 커밋 금지), Team ID JJ2PDB3Q6S, client_id com.yksoon.gatjidolbom. 구현 방향: 로그인 시 authorizationCode 저장 또는 탈퇴 시 재인증으로 code 획득 -> Edge Function에서 client_secret(JWT) 생성 -> https://appleid.apple.com/auth/revoke 호출 -> 이후 delete_my_account.
- [완료 2026-12-12] 네이버·Google 로그인 일반 사용자 동작 확인(사용자 확인). 남은 확인: 네이버 PC 웹 서비스 URL을 개발용 `http://sa6400.tail444962.ts.net:8081` → `https://yksoon.github.io/gatjidolbom/` 로 변경, 앱 로그인 재확인, 검수 요청(필요시 iOS/Android 환경 추가).
- 카카오 출시 전 점검.
- 비밀값 재발급(대화 기록 노출): Supabase secret key·DB 비밀번호·sbp_ 토큰, 카카오/네이버 Client Secret → 재등록.
- [완료 2026-12-09] Supabase 커스텀 SMTP: Gmail SMTP(smtp.gmail.com:465, 발신 gatjidolbom.app@gmail.com, 앱 비밀번호는 /root/.persist/secrets/smtp-gmail-app-password.txt), 발송 한도 시간당 30통, 가입 확인·재설정·이메일 변경·매직링크·초대 템플릿 한국어(링크 방식)로 교체.
- [완료 2026-12-08] `plan_tier`·`ads_removed`·`archive_retention_days` 클라이언트 update 권한 회수(0008, Management API로 원격 적용·검증). 플랜 전환은 service_role·관리 SQL만. 결제 도입 시 서버 검증이 갱신. 프리뷰 '개발자 검증' 플랜 토글은 Supabase 모드에서 permission denied(로컬 모크에서만 동작).
- [인앱결제 2026-12-08] 비소모성 `com.yksoon.gatjidolbom.premium_lifetime`(₩2,000, 가족 공간 단위 평생 이용). 클라이언트 `expo-iap`(`src/native/iap(.native).ts`, `src/store/useIap.ts`, `PremiumCard`: 구매·구매 복원, 가격은 StoreKit) -> Edge Function `iap-verify`(JWS를 Apple Root CA G3 핀닝 체인으로 검증, bundleId·productId·환불 확인 -> service_role 로 care_spaces 를 paid 로, `iap_transactions` 기록(0009; 사용자·공간 FK on delete set null = 탈퇴 후에도 결제 기록 5년 보관)). 같은 함수가 App Store Server Notifications V2(REFUND/REVOKE 회수)도 받는다. **1.0.0 은 무료 출시: `IAP_RELEASE_ENABLED=false`(src/config/features.ts)라 결제 UI·StoreKit 호출 없음(PAID_UPSELL_VISIBLE = 개발모드 또는 IAP_RELEASE_ENABLED&&iOS).** 개발자 검증 카드는 `DEV_TOOLS_ENABLED`로 계속 숨김. 데모 모드 코드는 제거(LocalMock은 테스트·로컬 개발용 폴백만).
- [원격 2026-12-08] Auth uri_allow_list 에 `https://yksoon.github.io/gatjidolbom/**` 추가(site_url 은 NAS 프리뷰 그대로), 함수 시크릿 `APP_REDIRECT_ORIGINS`에 `https://yksoon.github.io` 추가·`APPLE_KEY_ID`/`APPLE_PRIVATE_KEY` 등록, `apple-revoke` 배포. 심사용 데모 계정 정보: `/root/.persist/secrets/gatjidolbom-review-account.txt`(600).
- **[완료] AdMob 실제 ID 교체**: 실제 App ID는 app.json `react-native-google-mobile-ads` 플러그인 `iosAppId`/`androidAppId`, 실제 배너 unit ID는 `src/config/ads.ts`의 `PROD_BANNER_UNIT_ID`(EAS env 미사용, 공개값). `__DEV__`·Jest에서는 항상 Google 테스트 unit ID, 실제 광고는 release 빌드에서만 요청.
- **[완료] SKAdNetwork 전체 목록 확장**: app.json `react-native-google-mobile-ads` 플러그인 `skAdNetworkItems`에 Google AdMob iOS 문서(developers.google.com/admob/ios/quick-start, 'Update your Info.plist')의 권장 목록 50개(중복 없음, 소문자 `xxxx.skadnetwork`)를 넣음 (2026-12-07).
- 위젯(App Group 등록).
- [완료 2026-12-07] 푸시 알림·전 탭 배너: 서버 반영, 빌드 10 TestFlight, 실기기 알림 확인 후 `feature/push-ads` → main 병합. 아래 '푸시 알림' 참고.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

### graphify 설치·운영 메모 (이 NAS 전용)
- 버전 0.9.112(`graphifyy[sql]`). 설치 위치 `/root/.persist/tools/graphify-lib`(pip --target, 컨테이너 재생성에도 보존). 실행 래퍼 `/root/.persist/tools/bin/graphify` (PATH에는 `/usr/local/bin/graphify` 링크).
- 컨테이너 재생성 후에는 `/root/.persist/tools/restore-graphify.sh` 1회 실행(PATH 링크·python 경로 복구). 스킬은 `~/.claude/skills/graphify/`(영속).
- 그래프 빌드는 AST 전용 `graphify update .`(로컬, LLM·외부 API 없음). 문서까지 의미 추출은 Claude Code에서 `/graphify .`.
- `graphify-out/`은 커밋하지 않는다(`.git/info/exclude`). 루트 `.gitignore`·`package.json`은 fingerprint 소스라 건드리지 않는다.
- git 훅(post-commit/checkout/merge/rewrite)이 커밋 후 백그라운드로 그래프를 갱신한다(로그 `/root/.cache/graphify-rebuild.log`). Claude Code 훅은 `.claude/settings.json`의 PreToolUse(검색·읽기 전 그래프 안내).

## 푸시 알림 (feature/push-ads, 원격 적용 완료 2026-12-07)
- APNs 키 4GGQ9YGX68 을 EAS(Expo 푸시 서비스)에 등록 완료(2026-12-07, EAS GraphQL API로 applePushKey 생성 후 @yksoon/gatjidolbom 의 iOS 앱 자격증명 `com.yksoon.gatjidolbom`에 연결). Push capability·프로필 재생성 내용은 'iOS 빌드·배포' 참고. 빌드 10 은 새 프로필로 서명된다.
- 클라이언트: `src/native/push(.native).ts`(expo-notifications, 웹은 스텁) · `src/store/usePush.ts`(권한·토큰·설정) · `src/lib/pushRegistry.ts`(RPC/RLS) · 오늘 탭 `PushPromptCard`(공간 생성·참여 후 설명 카드, 시스템 팝업은 '알림 켜기' 때만) · 설정 탭 `NotificationSettingsCard`(일정/체크인 따로 on/off, 정시|10분 전, 거부 시 기기 설정 안내). 로그아웃·탈퇴 전 `usePush.unregister()`로 토큰 삭제.
- DB `0007_push_notifications.sql`: `push_tokens`(등록은 `register_push_token` RPC, 본인 select/delete만), `notification_prefs`(본인 all), `notification_log`(service role 전용, unique(schedule_item_id,user_id,occurrence_date,kind)). 모두 auth.users cascade → `delete_my_account` 정합. 원격 전용 `supabase/remote/0007_cron.sql`(pg_cron 매분 + checkin_logs INSERT 트리거, Vault `notify_cron_secret`·`notify_functions_url`).
- Edge Functions `schedule-notify`·`checkin-notify`: `verify_jwt=false`, `x-notify-secret` == 함수 secret `NOTIFY_CRON_SECRET`. 순수 로직 `supabase/functions/_shared/notifyLogic.ts`(Jest 테스트 `notifyLogic.test.ts`). service role 은 Edge 기본 env만 사용.
- 일정 알림은 같은 공간 멤버 전원(사용자별 lead 0|10), 체크인 알림은 체크인한 본인 제외. 기준 시간대 Asia/Seoul. 기존 `space_members.push_token` 컬럼은 미사용(레거시).
- **원격 적용 현황(2026-12-07):** 0007 은 Management API(`POST /v1/projects/{ref}/database/query`)로 적용했다. 원격에 `supabase_migrations.schema_migrations` 가 없어 CLI 이력은 미기록이므로 `db push` 는 쓰지 않는다. 테이블 3개 RLS on, RPC `register_push_token` 확인. 함수 `schedule-notify`·`checkin-notify` 배포 완료. 확장 pg_cron·pg_net·supabase_vault 활성, Vault `notify_cron_secret`·`notify_functions_url` 등록, `supabase/remote/0007_cron.sql` 실행(cron `schedule-notify` 매분 + `notify_checkin_after_insert` 트리거; 트리거 함수는 예외를 삼켜 체크인 INSERT 를 막지 않음). 잘못된 시크릿 401·올바른 시크릿 200 확인, cron 실행 succeeded.
- **비밀값 위치(값은 적지 않음):** 공유 시크릿 `/root/.persist/secrets/gatjidolbom-notify-cron-secret`(600, 함수 secret `NOTIFY_CRON_SECRET` 과 Vault `notify_cron_secret` 에 동일 값), Supabase 액세스 토큰 `/root/.persist/secrets/supabase-access-token.txt`.
