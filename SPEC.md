# SPEC — 설정 '언어' 메뉴 (2026-12-17)

## Goal & Release Type
설정 탭에서 앱 언어를 '기기 설정 따르기'(기본)/한국어/English/日本語/Español 중 직접 고르고, 즉시 반영·재시작 후에도 유지한다.
기존 i18next·expo-localization·AsyncStorage만 사용(새 네이티브 모듈·app.json 변경 없음). [배포 유형: JS-OTA] — 대상 런타임은 main HEAD = 1.0.6(iOS b326f6b1 / Android 24346269)만, 1.0.5 백포트 없음(신기능). 빌드 지시 없음.

## [DEV] Tasks (gatjidolbom-dev) — graphify query "detectLanguage syncLanguageWithDevice" 먼저
1. `src/i18n/languagePref.ts`(신규, themeStore 패턴): `LANGUAGE_KEY='gatjidolbom.language.v1'`, `LanguagePref = 'system' | Lang`, `parseLanguagePref(raw)`(미지원 값→null), zustand `useLanguageStore {pref, hydrated, hydrate(), setPref(p)}`. 'system'은 저장하지 않고 `removeItem`(테마와 동일: 명시 선택만 저장). 저장 실패는 삼키고 이번 실행엔 반영.
2. `src/i18n/index.ts`: 모듈 변수 `userPref: Lang|null` + `setUserLanguage(lang|null)`. `detectLanguage()` = `forcedLanguage() ?? userPref ?? resolveLanguage(getLocales())`. `syncLanguageWithDevice()`는 userPref 있으면 false(기기 변경 무시). `applyLanguagePref(pref)` = setUserLanguage → `instance.changeLanguage(detectLanguage())`, 바뀌었으면 true.
3. `src/app/_layout.tsx`: `useDeviceLanguage`를 `useAppLanguage`로 확장 — ① hydrate 후 applyLanguagePref ② store pref 구독 시 applyLanguagePref → `setLang(currentLocale())`(기존 `SafeAreaProvider key={lang}` 리마운트로 전체 재렌더) ③ 포그라운드 sync 유지. 깜빡임 방지: `bootReady`가 언어 hydrate 완료(또는 실패)도 기다리게(최대 대기 없이 AsyncStorage 1회). 리마운트 시 BootSplash 재생 금지(`returning`/완료 플래그 유지), 현재 라우트(설정 탭) 유지 확인. 라우트 가드 분기 불변.
4. 푸시 언어: 언어 변경(실효 언어가 바뀐 경우만) 후 authed+supabase+token 있으면 `registerPushToken(client, token, platform, currentLocale())` 재호출(`usePush`에 `refreshLocale()` 추가, 실패 무시·다음 sync에서 재시도). 서버 `push_tokens.locale`이 선택 언어를 따름 — SQL·Edge 변경 없음.
5. 자동 추종 확인(코드 변경 불필요, 테스트로 고정): 서버 오류문(`serverErrors.ts` currentLocale), 날짜/시간 포맷(`format.ts` tag()), 방침·약관 링크(`policyUrl` 기본 인자 currentLocale — 설정·로그인·DueConsentSheet), `babyDays`/`insight` 조사. 시간대는 공간 time_zone 그대로(언어와 무관).
6. 로그인 수단 순서(`login.tsx:43`): 그대로 `isKoreanAudience(currentLocale(), deviceRegion())` — 선택 언어 ko면 카카오·네이버 우선, 지역 KR이면 언어와 무관하게 국내 우선 유지(설정은 로그인 후라 로그인 전 선택은 기기 언어 또는 직전 저장값 적용).
7. 로그아웃·탈퇴 시 언어 선택은 기기 설정이라 유지(삭제하지 않음, 테마와 동일).
8. 테스트(`src/__tests__/languagePref.test.ts(x)` 신규 + i18n.test 보강): parse·저장/삭제·hydrate 복원, userPref가 기기 언어보다 우선, 'system' 복귀 시 기기 언어, userPref 있을 때 syncLanguageWithDevice false, policyUrl·formatDayWithDow·serverErrors가 선택 언어 반영, refreshLocale가 새 locale로 RPC 호출, LanguageCard 선택 시 store·AsyncStorage 반영. afterEach로 pref·언어 원복.
9. 완료 조건: `npx tsc --noEmit`·`npx expo lint`·`npm test`·`npx expo export --platform web --output-dir /tmp/gdb-lang`(후 삭제) 통과 + `npx expo-updates fingerprint:generate --platform ios`/`android` 최상위 hash가 b326f6b1… / 24346269…와 동일. 다르면 중단·보고(package.json·app.json 수정 금지).

## [DESIGN] Tasks (gatjidolbom-design, DEV 후 순차)
- `src/components/LanguageCard.tsx`(신규, ThemeCard와 같은 Card+Chip 구조, `useThemedStyles`·토큰만): 제목 `settings.languageTitle`, 설명 `settings.languageDesc`, Chip 5개 testID `language-system|ko|en|ja|es`. 언어명은 번역하지 않는 고유 이름 상수(한국어·English·日本語·Español), '기기 설정 따르기'만 번역 키 `settings.language_system`(4개 언어 locales json에 3키 추가: ko '기기 설정 따르기', en 'Use device language', ja '端末の設定に従う', es 'Usar idioma del dispositivo'). system 칩에 현재 기기 언어 보조표기 가능(예: '기기 설정 따르기 (English)').
- 배치: `src/app/(tabs)/settings.tsx` `<ThemeCard />` 바로 아래. 접근성: Chip `accessibilityState.selected`, 각 언어명에 해당 언어 `accessibilityLanguage`(iOS) 지정.
- 체크: 배너 위치·높이 불변(카드 추가로 체크인 버튼 인접 없음, 설정 탭 최하단 배너 1개 유지), Duo 분할(`Screen aside`)·레일에서 칩 줄바꿈 정상, 다크 대비 4.5:1, es/ja 긴 문자열 잘림 없음. 공정성 UX 영향 없음(경쟁 표현 없음).

## [DOCS] Tasks
- 개인정보 변동 없음(언어 선택은 기기 로컬 저장, 서버에 새 항목 없음 — push_tokens.locale은 기존 수집 항목, 값의 출처만 '기기 언어'→'앱 언어 설정'). 방침 갱신 불필요. 1.0.7 스토어 whatsNew 후보 한 줄만 store/ 메모(선택).

## [QA] Acceptance Criteria
1. 언어 전환: 설정에서 English→日本語→기기 설정 따르기 선택 시 화면 전체 즉시 전환, 설정 탭 유지·BootSplash 재생 없음, 앱 강제 종료·재실행 후 선택 유지(웹 프리뷰 새로고침으로 확인), '기기 설정 따르기' 저장 시 AsyncStorage 키 삭제.
2. 연동: 선택 언어로 날짜/요일 포맷·서버 오류문·방침/약관 URL(언어별 페이지)·로그인 수단 순서(ko 선택 시 국내 우선)가 바뀌고, 푸시 토큰 재등록 RPC에 새 locale 전달(테스트). 명시 선택 중 기기 언어 변경 후 포그라운드 복귀해도 선택 언어 유지.
3. 회귀: 검증 4종 통과(테스트 수 496 이상), fingerprint iOS/Android 1.0.6 런타임과 동일, 라우트 가드 4분기·세션 검증·테마 선택·배너 규칙 불변, 웹 export 정상.
