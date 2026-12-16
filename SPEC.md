# SPEC — AdMob 맞춤형 광고 허용 전환 (2026-12-16)

## Goal & Release Type
배너 광고 요청을 비맞춤 전용에서 맞춤형 허용으로 바꿔 일치율(13%)을 높인다. ATT·IDFA·네이티브 변경은 없다.
개인정보처리방침·스토어 신고를 같은 방침으로 맞춘다. 순서: DEV → QA → 정책 게시(web-docs-ops) → production OTA → push. [배포 유형: JS-OTA]

## [DEV] Tasks (gatjidolbom-dev, sonnet. 시작 전 graphify query "AD_REQUEST_OPTIONS")
1. `src/config/ads.ts:17` → `export const AD_REQUEST_OPTIONS = {} as const;` (옵션을 제거하면 SDK 기본값으로 맞춤형 허용. 타입은 `RequestOptions` 호환. 사용처는 `BannerAdSlot.native.tsx:27` 한 곳). 주석 :8 → "맞춤형 허용(UMP 동의가 있는 지역은 동의 결과를 따름), ATT 미사용·IDFA 미접근".
2. `src/lib/adsInit.ts:11` 주석: "비맞춤형" 표현 삭제. maxAdContentRating(일반 등급)·UMP canRequestAds 흐름·tagForChildDirected 설정은 그대로 둔다.
3. 테스트 갱신: `src/__tests__/pushClient.test.ts:14-15` → it('맞춤형 허용: 비맞춤 강제 옵션 없음'), `expect(AD_REQUEST_OPTIONS).not.toHaveProperty('requestNonPersonalizedAdsOnly')`. `src/__tests__/store.test.tsx:139` → `toEqual({})`.
4. 앱 내 안내 문구: `src/`(i18n 4개 언어 포함)에서 '비맞춤'·non-personalized·パーソナライズ·personaliz 문구가 없음을 PM이 확인했다. `AdDiagModal.tsx`도 해당 문구 없음. 다시 grep해서 있으면 "맞춤형 광고 허용"으로 고치고, 없으면 수정하지 않는다.
5. `app.json` extra.adsNote: @expo/fingerprint는 기본 설정에서 expoConfig 전체(extra 포함)를 해시하므로 바뀔 가능성이 크다. 판정 절차: ① 1~3 적용 후 `npx expo-updates fingerprint:generate --platform ios`/`android` hash 기록 ② adsNote를 "AdMob personalized ads allowed (UMP consent respected), no ATT/IDFA. ..."로 임시 수정해 다시 생성 ③ hash가 하나라도 다르면 adsNote를 즉시 원복하고 보고에 "adsNote 제외(fingerprint 영향)"라고 적는다. 같으면 유지한다.
6. 문서 동기화(.md만): `CLAUDE.md:19`·`README.md:44,50,131`의 "비맞춤형" 표현을 맞춤형 허용·ATT 미사용으로 수정한다.
7. 금지: `app.json` 네이티브 필드·`package.json`·플러그인·`.gitignore` 수정, expo-tracking-transparency·NSUserTrackingUsageDescription 추가, Android AD_ID 권한 차단·추가 설정.
8. 검증: tsc / expo lint / npm test(테스트 수) / web export. fingerprint 최상위 hash가 iOS `b21cdb43…`, Android `1b071bab…`(1.0.5 런타임)과 같아야 한다. 다르면 중단하고 보고한다.
9. OTA 범위: 1.0.5 런타임만. 1.0.3·1.0.4는 백포트하지 않는다(신규 방침이고 버그 수정이 아님. 구버전은 비맞춤 그대로라 방침 범위 안). 커밋은 한글로 하고, OTA는 정책 게시가 끝난 뒤 실행한다.

## [DESIGN] Tasks
- 없음. 화면·레이아웃·광고 위치는 바뀌지 않는다. 광고 비침범 규칙(완료 버튼 비인접, 로그인·웰컴·온보딩·시트 금지, 웹 숨김)은 QA 회귀 항목으로 확인한다.

## [DOCS] Tasks (gatjidolbom-docs, haiku) — "개인정보처리방침 갱신 필요" ON
1. 초안 `docs/policy-drafts/2026-12-16-personalized-ads-privacy-diff.md`: 원문 `docs/policy-drafts/2026-12-legal/privacy.{ko,en,ja,es}.md`(게시본 `/projects/yksoon.github.io/gatjidolbom/privacy*.html`) 기준 변경 전후 표 + 4개 언어 교체 문단. 시행일 2026-12-16 개정(또는 게시일).
   - 요약·광고 조항(ko :7,:87,:93,:120 해당 부분): "비맞춤형만" → "Google AdMob이 광고 식별자(Android 광고 ID)·기기 정보(기종·OS·언어·IP 기반 대략적 위치)·광고 상호작용을 맞춤형 광고 제공 목적으로 처리할 수 있음". iOS는 ATT를 요청하지 않아 IDFA에 접근하지 않는다(제한된 신호로 처리). 아기 정보·일정·기록은 광고 SDK로 전송하지 않는다.
   - 거부 방법: Android 설정 > Google > 광고(또는 개인정보 보호 > 광고) > 광고 ID 삭제/재설정. iOS 설정 > 개인정보 보호 및 보안 > 추적(앱 추적 허용 끄기)·Apple 광고 > 맞춤형 광고 끄기. Google 광고 설정 https://adssettings.google.com. EEA 등은 앱 설정 '광고 개인정보 옵션'(UMP).
   - 처리위탁/제3자 표(Google LLC), EEA 11.2 표 "광고 표시(비맞춤형)" → "광고 표시(맞춤형 포함)·법적 근거 동의", 11.3 문구 수정. 약관 `terms.*` 광고 문단의 "(비맞춤형)" 삭제.
   - 미국 주법(CCPA 등): 매출 기준 미만이라 의무는 없지만 "Do Not Sell/Share" 미해당 근거를 OPEN-QUESTIONS.md에 기록한다.
2. 스토어 문서 갱신: `store/ios/app-privacy.md:31,34,41,57`, `store/android/data-safety.md:22,60`, `store/android/app-content.md:15-16,23`, `store/android/listing.{ko,en}.md:48`(다음 listing 반영분), `store/ios/review-notes.md:26`.
3. 사용자 수동 체크리스트(초안 말미): ASC 앱 개인정보 — 기기 ID·광고 데이터 '서드파티 광고' 유지, 추적 여부 '아니오' 유지 근거(IDFA 미접근·ATT 없음). Google이 iOS에서 타사 데이터와 결합한다고 판단되면 ATT가 필요해지므로 iOS만 비맞춤으로 되돌리는 선택지를 명시. Play 데이터 보안 — 광고 ID·기기 ID '광고 또는 마케팅'(맞춤형) 체크, 앱 콘텐츠 > 광고 ID 선언 '예/광고' 용도 갱신. AdMob 콘솔 — 개인 맞춤 광고 설정 확인.
4. 게시는 web-docs-ops가 맡는다(초안 경로만 넘긴다). 게시가 끝나야 OTA를 실행한다.

## [QA] Acceptance Criteria (gatjidolbom-qa, haiku)
1. tsc·lint·npm test 전부 통과, web export 성공. `requestNonPersonalizedAdsOnly`가 src 런타임 코드에 0건. 갱신된 2개 테스트 통과.
2. fingerprint iOS/Android hash가 1.0.5 런타임(b21cdb43/1b071bab)과 일치(OTA 가능). `NSUserTrackingUsageDescription`·`expo-tracking-transparency`가 app.json·package.json에 0건.
3. 회귀: UMP canRequestAds 전 광고 미요청, 배너 위치·비침범 규칙, 광고 진단 모달 렌더(adDiag.test) 정상. adsNote가 바뀌었다면 fingerprint 불변을 다시 확인.
