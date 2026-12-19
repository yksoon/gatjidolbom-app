# SPEC — 초대 링크로 앱 열고 가족 공간 합류 (2026-12-19)

## Goal & Release Type
공유 링크 한 번으로 설치된 앱이 열리고 초대 코드가 합류 화면에 자동 입력되게 한다(미설치면 웹 초대 페이지에서 코드 복사 + 스토어 안내).
[배포 유형: JS-OTA(앱) + 웹사이트 정적 페이지] — app.json scheme `gatjidolbom`은 1.0.6 네이티브에 이미 포함(iOS CFBundleURLSchemes, Android scheme intent-filter는 prebuild가 자동 생성) → app.json·plugins·package.json 수정 금지, fingerprint iOS b326f6b1 / Android 24346269 불변 필수. 빌드 지시 없음. 2단계(Universal/App Links)는 아래 설계만, 원격 빌드 없음.

## [DEV] Tasks — gatjidolbom-dev (graphify query로 nativeIntent·routeGuard·onboarding·inviteShare 먼저 확인)
1. `src/lib/pendingInvite.ts`(신규): Zustand `usePendingInvite {code|null, savedAt}` + AsyncStorage `gatjidolbom.pendingInvite.v1` 영속(웹 OAuth 리다이렉트 대비). `capture(raw)`: `normalizeInviteCode`→`isPlausibleInviteCode` 실패면 무시, 성공 시 메모리 즉시 set + 저장(fire-and-forget, 실패 무시). `hydrate()`(bootstrap 때 1회, 24시간 TTL 지나면 삭제), `consume()`/`clear()`. **signOut 세션 정리에서 지우지 않는다**(부팅 잔여세션 정리 중에 받은 코드 유실 방지, TTL로만 만료).
2. `src/lib/nativeIntent.ts` `mapNativePath`: 경로가 `/invite`면 쿼리 `code` 추출→`capture`, 반환 `'/'`(이후 기존 가드가 상태별 분기). `/auth/callback`·카카오 OAuth 잔여 처리 순서·동작 불변. 잘못된/없는 code도 `'/'`.
3. `src/app/invite.tsx`(신규 라우트, 웹·폴백용, UI 없음): `useLocalSearchParams().code`→`capture`→`router.replace('/')`. `src/lib/routeGuard.ts`: `/invite`는 `/auth/callback`처럼 가드 통과(null) — invite 화면이 직접 이동.
4. `src/app/onboarding.tsx`: 마운트 시(및 pending 변경 시) pending code 있으면 `mode='join'`, 코드 칸 `formatInviteCode`로 채움, 이름 칸 포커스. 자동 합류 금지(사용자가 '참여하기' 눌러야 기존 `joinSpace` 실행). 합류 성공 또는 사용자가 '새로 만들기' 선택 시 `clear()`. 합류 실패(만료·없는 코드)는 기존 오류 표시 그대로, pending은 clear.
5. 이미 공간 소속(authed+hasSpace)으로 pending 존재: `src/hooks/useInviteLinkNotice.ts`(신규)를 `(tabs)/index.tsx`에서 1회 호출 → pending 코드가 내 공간 코드와 같으면 조용히 clear, 다르면 기존 Alert/ConfirmDialog로 `invite.alreadyInSpace` 안내 후 clear(공간 이동 기능 없음).
6. `src/lib/inviteShare.ts`: `buildInviteUrl(rawCode)` = `https://yksoon.github.io/gatjidolbom/invite.html?code=${formatInviteCode(code)}`(encodeURIComponent), 메시지 url에 사용. 메시지 본문 코드 줄 유지(locale `settings.shareMessage` 그대로).
7. locales ko/en/ja/es: `invite.alreadyInSpace`, `invite.prefilledHint`("초대 링크로 받은 코드예요"), `invite.loginHint`("로그인하면 코드 {code}로 바로 참여할 수 있어요") 추가. 4종 키 일치 테스트 통과.
8. 테스트: pendingInvite(정규화·무효 무시·TTL), mapNativePath(`gatjidolbom://invite?code=c6xl-eflb`→'/' + capture, 콜백·카카오 회귀), routeGuard(`/invite` 통과), inviteShare(URL 포함). 
완료 조건: tsc·expo lint·npm test·expo export web 전부 통과 + `fingerprint:generate --platform ios/android` hash가 b326f6b1/24346269와 동일. 로컬 커밋(한글)까지, push·OTA는 사용자 승인 후. 개인정보: 신규 수집 없음(코드는 기기에만 임시 저장).

## [DEV-WEB] Tasks — web-docs-ops (`/projects/yksoon.github.io/gatjidolbom/invite.html` 신규, 1파일 자체 완결)
- 코드 처리: `URLSearchParams.get('code')`→영숫자만 남기고 대문자→`/^[A-HJ-NP-Z2-9]{6,8}$/` 검증 실패면 "코드가 올바르지 않아요"+랜딩 링크. 표시는 `textContent`만(innerHTML·document.write 금지), 스킴 URL에는 정규화 코드만 넣음. 외부 스크립트·추적·쿠키 없음(개인정보 변동 없음).
- UI: 큰 코드 표시 + '코드 복사'(navigator.clipboard, 실패 시 선택 상태), 주 버튼 '앱에서 열기', 보조 App Store(`https://apps.apple.com/app/id6843891942`)·Google Play(`https://play.google.com/store/apps/details?id=com.yksoon.gatjidolbom`) 버튼, 안내 "앱 설치 후 '코드로 참여하기'에 붙여넣기".
- 앱 열기 URL: Android = `intent://invite?code=<C>#Intent;scheme=gatjidolbom;package=com.yksoon.gatjidolbom;S.browser_fallback_url=<encoded Play URL>;end`, iOS·기타 = `gatjidolbom://invite?code=<C>`.
- 자동 시도: Android(카카오 인앱 포함)만 로드 시 1회 intent 이동. iOS는 미설치 시 Safari "주소 유효하지 않음" 경고가 뜨므로 자동 시도 없이 버튼만. 카카오 인앱(UA `KAKAOTALK`)에서 iOS 버튼이 안 먹을 때 대비 '다른 브라우저로 열기' 링크 = `kakaotalk://web/openExternal?url=<현재URL 인코딩>`.
- 언어: 공유 URL이 하나라 파일 분리 대신 `navigator.language` 기준 ko/en/ja/es 문자열 내장(미지원 en), `<html lang>` 갱신. 스타일은 index.html과 같은 톤(인라인 style), `<meta name="robots" content="noindex">`, viewport 모바일.
- 완료 조건: 로컬 정적 확인(유효/무효/XSS `?code=<script>` 무해), 로컬 커밋(한글)까지. push는 사용자 승인 후이며 **앱 OTA보다 먼저** 배포(404 링크 방지).

## [DESIGN] Tasks — gatjidolbom-design (DEV 이후 순차, `onboarding.tsx`·`login.tsx`)
- 합류 화면 코드 칸 아래 `invite.prefilledHint` 작은 Soft 문구+key 아이콘, useTheme 토큰만. login.tsx 상단(로고 아래)에 pending 있을 때만 `invite.loginHint` 한 줄 칩(로그인 버튼과 겹치지 않게). 로그인·웰컴·온보딩 광고 금지 유지, 공정성 문구(경쟁·순위) 없음 확인. 검증 4종 통과.

## [DOCS] Tasks
- 개인정보처리방침 갱신 불필요(수집 항목 변동 없음). 2단계 메모만 PROGRESS에: 다음 네이티브 버전에서 app.json `ios.associatedDomains: ["applinks:yksoon.github.io"]`(프로비저닝 프로필 capability 재생성 필요), `android.intentFilters`(autoVerify, https, host yksoon.github.io, pathPrefix /gatjidolbom/invite), 사이트 루트 `/.well-known/apple-app-site-association`(JJ2PDB3Q6S.com.yksoon.gatjidolbom, paths `/gatjidolbom/invite*`, 확장자 없음·application/json) + `assetlinks.json`(Play 앱 서명 SHA-256 + 업로드 키). `.nojekyll` 이미 있어 dot 폴더 서빙됨. nativeIntent가 `/gatjidolbom/invite.html`도 `/invite`로 매핑하도록 그때 확장. 빌드는 Native-Build(둘 다).

## [QA] Acceptance Criteria
1. 딥링크: `gatjidolbom://invite?code=c6xl-eflb` — 무세션→웰컴/로그인(로그인 힌트)→로그인 후 onboarding 합류 모드에 `C6XL-EFLB` 자동 입력, 누르기 전 합류 안 됨; 공간 소속 시 안내 1회; 무효 코드는 무시. 웹 `/invite?code=` 동일.
2. 회귀: `/auth/callback`(네이버)·카카오 `kakao…://oauth` 매핑, 부팅 가드 4분기, signOut 정리 동작 불변. 공유 메시지에 코드 줄 + `invite.html?code=` URL.
3. 플랫폼: fingerprint iOS b326f6b1 / Android 24346269 동일(OTA 가능), app.json·plugins·package.json diff 없음, invite.html XSS·외부 스크립트 없음, tsc·lint·test·export 통과.
