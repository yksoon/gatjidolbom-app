# SPEC — 1.0.6 준비 (2026-12-16, 빌드·제출·OTA·원격 DB/Edge 없음, QA까지만)
## Goal & Release Type
1.0.5 심사 대기 중 1.0.6 네이티브 릴리스를 준비: adsNote 맞춤형 반영·Android 저장소 권한 차단·서버 RPC 오류문 4개 언어 매핑·Duo 스크린샷 4개 언어 재현 스크립트·릴리스 노트.
[배포 유형: Native-Build] app.json(extra·android) 변경으로 fingerprint 변경 → OTA 불가. 빌드·제출은 1.0.5 승인 후 별도 지시. SQL 변경 없음(원격 적용 없음).
개인정보 수집 항목 변동 없음(권한 축소·문구·오류 번역만) → 방침 갱신 불필요, ASC 라벨·Play 데이터 보안 변경 없음.

## [DEV] Tasks (gatjidolbom-dev) — 작업 전 graphify query, package.json·루트 .gitignore 수정 금지
1. `app.json`: `expo.version` 1.0.5→1.0.6(빌드 번호는 EAS remote autoIncrement, 손대지 않음). `adsNote`를 "AdMob personalized ads allowed per UMP consent (request options {}), no ATT. Never add NSUserTrackingUsageDescription / expo-tracking-transparency. ..."로 교체(배너 경로·ID 위치 문장 유지).
2. `app.json` `expo.android.blockedPermissions`에 `android.permission.READ_EXTERNAL_STORAGE`·`android.permission.WRITE_EXTERNAL_STORAGE` 추가(기존 항목 유지, 중복 금지). 확인: `npx expo config --type introspect`의 AndroidManifest에 두 권한이 `tools:node="remove"`로 나오는지.
3. 서버 오류 i18n — 신규 `src/i18n/serverErrors.ts`(src/app 밖):
   - `mapServerMessage(msg: string): string | null` = 서버 원문(trim) 정확 일치 표 → `t('serverErrors.<key>')`. 키: notAuthenticated('로그인이 필요해요.'·'not authenticated'), nameLength('공간 이름은 20자, 호칭은 12자 이내로 적어 주세요.'), displayLength('호칭은 12자 이내로…'), alreadyInSpace('이미 가족 공간에 속해 있어요.'), alreadyInOtherSpace('이미 다른 가족 공간에 속해 있어요.'), inviteCheck('초대 코드를 다시 확인해 주세요.'), inviteNotFound('초대 코드를 찾을 수 없어요…'), spaceFull('무료 플랜은 양육자 2명까지…'), invalidPushToken, invalidPlatform, invalidTimeZone, invalidLocale, noSpace('가족 공간이 없어요.'), ownerOnlyTimeZone, withMembersOnly(0011:28), withMembersEdit(0011:51), notMember('not_member'). 원문 전체 목록은 `supabase/migrations/0003·0007·0011·0012·0013`의 `raise exception` grep으로 누락 없이 채운다(0013 due_date_consent_required는 기존 `domain/dueConsent.ts` 유지).
   - 표에 없는 한글 원문: 현재 언어가 ko면 원문 그대로, 그 외 언어면 `errors.generic`+코드 접미사(한국어 노출 금지).
   - `src/auth/errors.ts:55` `if (m && HANGUL.test(m)) return m;` 앞에 `mapServerMessage(m)` 적용 후 위 규칙. `src/data/supabaseRepository.ts:11` `fail()`은 `toApiError(error, mapAuthError(error))`로(code·status 보존 → `judgeSessionError`·`reportApiError` 판정 불변 확인).
   - `src/i18n/locales/{ko,en,ja,es}.json`에 `serverErrors.*` 동일 키 추가(ko 값 = 서버 원문과 동일).
4. 테스트 `src/__tests__/serverErrors.test.ts`: 4개 언어 × 대표 5개 매핑, 표 밖 한글의 en 폴백, 키 집합 4개 언어 일치, 기존 boot.test(toApiError 코드 보존) 회귀.
5. 검증 4종 + `fingerprint:generate --platform ios/android` 해시를 보고(1.0.5 b21cdb43/1b071bab와 달라야 정상). 로컬 커밋까지, push 없음.

## [DESIGN] Tasks (gatjidolbom-design) — Duo 다국어 스크린샷, 앱 소스 수정 금지
- 위치: `/projects/store-art-drafts/gatjidolbom/v6/tools/`(앱 저장소 밖 = PNG 미커밋). 참고 `/projects/reset-day-app/scripts/build-store-screenshots.mjs` iphone-duo 타깃(규격·알파 0·금칙어 가드).
- `capture.mjs` SETS에 `duo-outer`(세로, sim `duo-outer-port`), `duo-inner`(가로, sim `duo-inner-land`, 폭≥900 2열 분할) 추가. 캡처용 export는 `EXPO_PUBLIC_SIM_INSETS=1 EXPO_PUBLIC_FORCE_LOCALE=$L`로 /tmp에만(프로덕션 env 금지), 서버 포트 18431(8081·4173 금지).
- `compose.mjs`에 `--only duo-outer,duo-inner` 출력 추가: `../<lang>/duo-outer/01~05.png` 1398x2034, `../<lang>/duo-inner/01~05.png` 2853x2007, RGB(알파 채널 없음), 캡션은 기존 v6 5장 카피(langs.json) 재사용.
- 체크: 레일 탭이 상태 열과 겹치지 않음, 내부 가로 2열 거터 24(힌지) 위에 글자·카드 없음, 배너는 콘텐츠 최하단 1개만(열 안 배너·체크인 버튼 인접 금지), 기여도 순위/승패 표현 없음, 다크·라이트 중 기존 v6 톤 유지. README에 재현 명령 추가, `compose.mjs --check`로 크기·알파 감사.

## [DOCS] Tasks (gatjidolbom-docs)
- `store/android/release-notes-1.0.6.{ko,en,ja,es}.txt`(Play 500자 이내) + `store/ios/whats-new-1.0.6.md`(4개 언어, ASC 4000자 이내). 내용: ① 한국어 외 언어에서 오류 안내가 해당 언어로 표시 ② 안정성 개선(Android 불필요한 저장소 권한 제거) ③ 큰 화면(iPhone 접이식) 스크린샷 갱신은 노트에 쓰지 않음. 1.0.5 노트(`store/android/release-notes-1.0.5.*.txt`) 톤·용어(glossary `store/aso/glossary.md`) 준수, 광고 문구 금지.
- 개인정보처리방침 갱신 불필요(플래그 off). Play 데이터 보안·ASC 라벨 변경 없음을 노트 파일 상단 주석이 아닌 보고에만 기재.

## 실행 순서
DEV·DESIGN·DOCS 병렬 가능(파일 겹침 없음: app.json/src ↔ store-art-drafts ↔ store/). 단 DESIGN 캡처 export는 DEV의 locales 변경과 무관. 이후 QA 단독.

## [QA] Acceptance Criteria
1. tsc·expo lint·npm test(신규 serverErrors 포함, 실패 0)·web export 통과, SQL 무변경이라 verify:sql 생략 가능. introspect: Android 매니페스트에 READ/WRITE_EXTERNAL_STORAGE 없음(remove), iOS에 NSUserTrackingUsageDescription 없음, version 1.0.6, fingerprint가 1.0.5 런타임과 다름(네이티브 빌드 필요 확인).
2. 오류 i18n: en/ja/es 로케일에서 서버 한글 원문(예: '초대 코드를 찾을 수 없어요…', '이미 가족 공간에 속해 있어요.')이 해당 언어로, 미등록 한글은 generic+코드로 표시되고 ko는 원문 유지. 세션 판정(signOut/retry/keep) 회귀 없음.
3. Duo: 4개 언어 × (외부 1398x2034 5장 + 내부 2853x2007 5장) = 40장, 알파 없음, 금칙어·광고 침범 없음, git status에 PNG 미포함. 릴리스 노트 4개 언어 글자 수 한도 충족.
