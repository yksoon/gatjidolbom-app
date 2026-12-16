# SPEC — 다국어(en·ko·ja·es)·글로벌 전환 + Android 1.0.5 비공개 테스트 (2026-12-16, gatjidolbom-pm)

## 확정 사항
- 앱 표시 이름(2026-12-16 사용자 확정): en GatjiCare · ja いっしょ育児 · es Crianza Juntos · ko 같이돌봄 (유지)

## Goal & Release Type
기기 언어를 따르는 4개 언어(미지원→en) 앱 + 4개 언어 스토어 이미지·ASO를 만들고, Android 1.0.5 AAB를 비공개 테스트(Alpha)에 올린다.
[배포 유형: Native-Build (expo-localization·app.json locales → iOS/Android fingerprint 변경, OTA 불가)] + [Edge/SQL-승인완료(2026-12-16 사용자): D1·D2 원격 적용, D3 iOS 제출, D4 정책 배포 — 전부 QA PASS 후. 아래 '추가 섹션(2차 결정)'이 앞 섹션과 충돌하면 추가 섹션이 우선]
- 현황: i18n 라이브러리 없음, `locales/ko.json`은 iOS 표시 이름(CFBundleDisplayName)뿐, `src/` 한글 리터럴 81개 파일·약 360곳 이상(JSX 텍스트 포함하면 더 많음), Play 서비스 계정 키 없음(`/root/.persist/secrets/`에 없음, eas.json submit.android에 키 경로 없음).
- 개인정보: 이번 빌드는 수집 항목 변동 없음(기기 언어·시간대는 기기 안에서만 읽음). 단 승인 대기 D2(push_tokens.locale 저장)를 진행하면 "개인정보처리방침 갱신 필요". 해외 출시는 방침·약관 en/ja/es 번역본이 필요하다.
- 버전: app.json `version` 1.0.4 → **1.0.5**, 빌드 번호는 EAS remote autoIncrement, runtimeVersion fingerprint 유지. 1.0.4(iOS 심사 중) 대상 OTA는 이후 `release/1.0.4` worktree에서만 보낸다(N/N-1 규칙).

## [DEV] Tasks (gatjidolbom-dev, sonnet)
- 작업 전 `graphify query`/`explain`/`path`로 관련 코드를 먼저 찾고 그래프가 가리킨 파일만 열 것. 수정 후 `graphify update .`. `ios/`·`android/` 생성·편집 금지(확인용 prebuild는 /tmp 복사본에서만).
1. 인프라: `npx expo install expo-localization i18next react-i18next`. Hermes는 Intl.PluralRules가 없으니 `compatibilityJSON: 'v3'`(또는 `intl-pluralrules` 폴리필) 사용. 새 파일 `src/i18n/index.ts`(init, `t`, `currentLocale()`), `src/i18n/locales/{ko,en,ja,es}.json`(같은 키, 네임스페이스 tabs·today·calendar·flow·settings·auth·onboarding·welcome·push·errors·common), `src/i18n/format.ts`(Intl.DateTimeFormat·NumberFormat 래퍼). 언어 결정 함수 `resolveLanguage(getLocales())`: languageCode ∈ {ko,en,ja,es}이면 그 언어, 아니면 en. 앱 설정의 언어 선택 UI는 만들지 않는다(기기·OS 앱별 언어 설정을 따름). 포그라운드 복귀 때 `getLocales()`를 다시 읽어 바뀌었으면 `i18n.changeLanguage`.
2. app.json: `infoPlist.CFBundleLocalizations` ["en","ko","ja","es"], `CFBundleDevelopmentRegion` "en", `expo.locales`에 `{ko,en,ja,es}: ./locales/<lang>.json`(CFBundleDisplayName·CFBundleName), 플러그인 `["expo-localization", { "supportedLocales": { "ios": [...4], "android": [...4] } }]`(Android 13 앱별 언어). 표시 이름 en/ja/es 값은 사용자 확정 전까지 docs 제안 1안을 쓰고 빌드 전 확인받는다. NSUserTrackingUsageDescription 추가 금지.
3. 문자열 추출: `src/app/**`·`src/components/**`·`src/auth/errors.ts`·`src/domain/{babyDays,insight,checkin,coreWeights,recurrence,report,timePicker,types}.ts`·`src/lib/{pushPrefs,quickDone,welcomeSlides}.ts`·`src/store/{useIap,usePush}.ts`·`src/utils/{adStatus,appVersion}.ts`·`src/native/push.native.ts`(iOS 알림 액션 '완료' 제목)의 사용자 노출 문구를 `t()`로. 도메인 함수는 문구를 반환하지 말고 키+파라미터를 반환하거나 `t`를 인자로 받는다. 복수형(일·개월·명)은 i18next plural 키. `src/data/seed.ts`의 기본 일정 제목은 공간 생성 시점 언어로 넣는다(이미 저장된 사용자 데이터는 번역하지 않음). `[diag]`/`[ads]` 로그·내부 값(one_off 등)은 그대로.
4. 날짜·숫자: 하드코딩 '월/일/오전/오후/요일' 표기를 `format.ts`로. 시·분은 로캘 기본(en 12시간, ko·ja·es 24시간 허용). 주 시작은 일요일 유지(로직 변경 없음).
5. 시간대(KST): 계산 기준은 이번 빌드에서 Asia/Seoul 유지(서버 cron·notifyLogic과 일치해야 하므로). `src/domain/kst.ts`에 `SPACE_TIME_ZONE = 'Asia/Seoul'` 상수 하나로 모으고 자정 뱃지·autoRefresh·timeSlot·adStatus가 이것만 쓰게 정리(동작 불변, 테스트 유지). 기기 시간대가 Asia/Seoul이 아니면 오늘·캘린더 상단에 `t('common.timesInKst')` 한 줄 안내. 실제 전환은 승인 대기 D1.
6. 소셜 로그인 노출(`src/auth/providers.ts`·`src/app/login.tsx`): 언어 ko이거나 지역 KR이면 기존 순서 그대로. 그 외에는 Apple(iOS)·Google·'이메일로 계속하기'만 보이고 카카오·네이버는 '다른 방법으로 로그인(Kakao·Naver)' 접힘 링크 안에 둔다(기존 해외 거주 한국인 사용자 접근 유지). env 플래그 로직은 그대로.
7. 웹 캡처용 강제 언어: `EXPO_PUBLIC_FORCE_LOCALE=<ko|en|ja|es>`(export 전용, simInsets와 같은 방식, 프로덕션 env에 넣지 않음).
8. 테스트: resolveLanguage(ko·ja-JP·es-MX·fr→en·zh→en), 4개 JSON 키 집합 동일·빈 값 없음·`{{변수}}` 일치, 로그인 노출 분기, KST 안내 조건, 기존 테스트 전부(문구 기대값은 ko 고정으로 init). 검증 4종 + `fingerprint:generate --platform ios/android` 새 hash 기록.
9. 빌드·제출(QA PASS 후, 사용자 승인 완료 범위): 한글 커밋 → `eas build -p android --profile production --non-interactive` → AAB versionCode·빌드 ID·Android 런타임 기록 → **Play 서비스 계정이 없어 `eas submit` 불가 → 사용자가 Play 콘솔 > 비공개 테스트(Alpha) 트랙에 AAB 수동 업로드**(AAB URL과 `store/android/release-notes-1.0.5.<lang>.txt` 4개 전달) → push origin main. 자동 제출을 원하면 사용자가 서비스 계정 JSON을 `/root/.persist/secrets/`에 두고 eas.json `submit.production.android.serviceAccountKeyPath` 추가 + track `alpha`로 바꾼 뒤 `eas submit -p android --non-interactive`(다음 회차). iOS 빌드·제출·OTA 하지 않음. 버전 태그는 출시 후.

## [DESIGN] Tasks (gatjidolbom-design, sonnet) — dev·docs 리뷰 후 순차
1. 잘림 점검: web export(`EXPO_PUBLIC_FORCE_LOCALE`)로 375x667·402x874·360x800·Duo 외부 세로·폭 900 분할, 4개 언어 × 4탭+로그인·웰컴·온보딩·바텀시트, 글자 크기 최대(접근성) 1회. es(가장 김)·ja(줄바꿈) 우선. 수정은 `numberOfLines`·`flexShrink`·`adjustsFontSizeToFit`(탭 라벨만)·줄바꿈 허용으로, 문구 단축은 docs에 요청. 색은 `useTheme()` 토큰만.
2. 공정성 UX: 4개 언어 모두 기여도에 순위·승패·점수 표현이 없는지 확인(en win/rank/score, ja 勝ち/ランキング/順位, es ganar/ranking/puntuación). 배너는 탭바 위 1개 유지, 긴 언어 때문에 완료 버튼과 붙지 않는지 확인. 로그인·웰컴·온보딩에 광고 없음.
3. 스토어 이미지(4개 언어, v6): `/projects/store-art-drafts/gatjidolbom/v6/<lang>/` 원본, Play 납품 `store/android/graphics/<lang>/`. 카피는 docs의 `store/aso/aso.<lang>.json` screenshotCaptions만 사용. 화면 속 예시 데이터도 언어별(아기 이름 ko 하린·en Mia·ja ハル·es Lucía). 글꼴: ko·en·es Pretendard, ja Noto Sans JP(Pretendard에 가나·한자 없음, 두부(□) 금지).
   - iOS: 6.9형 1320x2868 5장 + Duo 세트(기존 v5 규격 동일) 5장씩. Play: 휴대전화 1080x1920 5장, 피처 그래픽 1024x500, 아이콘 512x512(언어 공통). PNG/JPEG 24비트·알파 없음, Play 8MB 이하·아이콘 1MB 이하.

## [DOCS] Tasks (gatjidolbom-docs, haiku) — 개인정보처리방침 갱신 필요(번역본 신설, D2 진행 시 항목 추가)
1. ASO(dev와 병렬): `store/aso/aso.{ko,en,ja,es}.json` 키 `iosName·iosSubtitle·iosKeywords·iosPromoText·iosDescription·playTitle·playShort·playFull·releaseNotes·screenshotCaptions[5]·displayName`. 스페인어 1벌을 es-ES·es-MX(iOS)/es-ES·es-419(Play)에 공용(중립 tú, vosotros 금지). 키워드는 쉼표만·공백 없음·앱 이름 단어 중복 금지. 일본어는 です/ます체. 릴리즈 노트 `store/android/release-notes-1.0.5.{ko,en,ja,es}.txt`(Play 500자 이하), `store/android/listing.{en,ja,es}.md`, `store/ios/store.config.json`에 en-US·ja·es-ES·es-MX 추가(제출은 안 함).
2. 표시 이름 제안 3안(en·ja·es, 홈 화면 12자 안팎) → 사용자 확정 필요.
3. 앱 문구 원어민 검토(dev 완료 후): `src/i18n/locales/{en,ja,es}.json` 값만 수정(키 변경 금지). 용어: 돌봄 care/ケア/cuidado, 완료 Done/完了/Hecho, 미완료 Not done/未完了/Pendiente, 함께 Together/いっしょに/Juntos, 오늘만 Today only/今日だけ/Solo hoy, 돌봄 흐름 Care flow/ケアの流れ/Flujo de cuidado, 돌봄 공간 care space/ケアスペース/espacio de cuidado.
4. 정책 초안: 개인정보처리방침·이용약관·계정 삭제 안내 en/ja/es 번역 초안 `docs/policy-drafts/{privacy,terms,delete-account}.<lang>.md`(한국어 원문 기준, 국외 이전: Supabase·Expo·Google AdMob 명시, 시행일 공란). 실배포는 web-docs-ops(승인 대기).

## [QA] Acceptance Criteria (gatjidolbom-qa, haiku)
1. 언어·회귀: tsc·lint·npm test(키 동일성 포함)·web export 통과, fingerprint가 1.0.4와 **다름**을 확인(네이티브 빌드 전제). FORCE_LOCALE 4개 언어에서 한글 잔존 0(ko 제외), fr 기기→en. KST 동작·자정 뱃지·autoRefresh·로그인 가드(welcome/login/onboarding/Today)·세션 signOut/retry/keep 테스트 불변. 비ko에서 카카오·네이버 접힘, ko에서 기존 노출.
2. ASO 검수(node로 자동 계산, 언어별 표): iOS 이름 ≤30자·부제 ≤30자·키워드 ≤100바이트(UTF-8, ja·ko는 1자 3바이트)·홍보 문구 ≤170자·설명 ≤4000자, Play 제목 ≤30자·짧은 설명 ≤80자·긴 설명 ≤4000자·릴리즈 노트 ≤500자. 금지 표현 0건: 최상급(최고·1위·best·#1·top·最高·No.1·mejor·número 1), 가격·무료(무료·free·無料·gratis·₩·$·할인), 경쟁사·타 브랜드명, Play 제목·그래픽의 이모지·대문자 남발. 원어민 자연스러움: 기계 번역 어투·경어 혼용·스페인 지역어 혼용 없음.
3. 이미지 검수: 해상도(1320x2868·Duo 규격·1080x1920·1024x500·512x512) 정확, 알파 없음, 용량 한도, 캡션 잘림·겹침 없음, ja 두부 글리프 0, 화면 속 언어와 캡션 언어 일치, 순위·승패 표현 없음, Apple/Google 기기 프레임·상표 오용 없음. FAIL 시 해당 팀(dev/design/docs)으로 반려.

## 추가 섹션(2차 결정, 2026-12-16) — 앞 섹션은 수정하지 않고 아래가 대체·보완
### DEV 1b — UMP 광고 동의 (EEA 포함, 1.0.5 범위)
- `react-native-google-mobile-ads`의 `AdsConsent`(UMP 내장, 새 패키지 없음): 새 `src/native/adsConsent(.native).ts`(웹 스텁) + `src/store/useAdConsent.ts`. 부팅 뒤 비차단으로 `AdsConsent.gatherConsent()`(8초 타임아웃, 라우트 가드·BootSplash를 기다리게 하지 않음) → `canRequestAds`가 true일 때만 `BannerAdSlot.native.tsx`가 광고 요청(false·오류면 높이 0). `requestNonPersonalizedAdsOnly: true` 유지. 설정 탭에 `privacyOptionsRequirementStatus === REQUIRED`일 때만 '광고 개인정보 옵션' 행 → `showPrivacyOptionsForm()`. 로그아웃·탈퇴 때 동의 상태는 기기 유지(UMP 표준), `AdDiagModal`에 consentStatus 표시. __DEV__에서는 `debugGeography: EEA`+테스트 기기 ID로 확인. ATT·NSUserTrackingUsageDescription 추가 금지.
- 동의 화면 문구는 AdMob 콘솔 '개인정보 보호 및 메시지 > GDPR 메시지'가 그린다(사용자 콘솔 작업: 메시지 생성·언어 en/ko/ja/es 선택·개인정보처리방침 URL 입력·게시). 앱 쪽 행 라벨·안내만 i18n 키 `settings.adPrivacy*` 4개 언어. 테스트: canRequestAds false면 광고 요청 0, 타임아웃이어도 부팅 진행.
- 개인정보 영향: Google(UMP)이 동의 판단을 위해 기기 정보·IP를 처리하고 TC 문자열(IABTCF_*)이 기기에 저장됨 → 개인정보처리방침 갱신 필요(DOCS 5).
### DEV 2b — D1 공간 시간대 + D2 푸시 다국어 (코드는 1단계 끝난 뒤, 원격 적용은 QA PASS 후)
- `supabase/migrations/0012_timezone_locale.sql`: `care_spaces.time_zone text not null default 'Asia/Seoul'`(검증은 공간 생성·변경 RPC에서 `pg_timezone_names` 존재 확인), `push_tokens.locale text`(ko|en|ja|es|null), `register_push_token`에 `p_locale text default null` 추가(옛 1.0.3·1.0.4 클라이언트 호출 그대로 동작). `npm run verify:sql`.
- 클라이언트: `kst.ts`의 `SPACE_TIME_ZONE`를 공간 값 `space.timeZone`으로 대체(Intl `timeZone` 기반 `zonedParts`/`makeZoned`, DST 있는 지역(es·en) 테스트 필수). 새 공간은 생성자 기기 시간대로 저장, 설정에 '공간 시간대'(owner만 '이 기기 시간대로 맞추기'). DEV 5의 KST 안내는 '기기 시간대 ≠ 공간 시간대'일 때로 바뀐다. 푸시 토큰 등록 때 `resolveLanguage` 값 전송.
- `supabase/functions/_shared/notifyLogic.ts`: 공간별 시간대로 일정 도래 계산, 문구는 토큰 locale별 4개 언어(null→ko, 기존 사용자 호환), title은 언어별 표시 이름. `notifyLogic.test.ts`에 시간대·DST·언어 케이스 추가.
- 원격 적용(QA PASS 후, 승인 완료): ① 0012를 Management API(`/v1/projects/accsckywjupwnustjtoc/database/query`)로 적용(`db push` 금지)·컬럼/RPC 확인 ② `npx supabase functions deploy schedule-notify --no-verify-jwt --use-api --yes`, checkin-notify 동일 ③ 테스트 푸시로 ko·en 문구와 cron succeeded 확인.
### DEV 9b — D3 iOS 1.0.5 (Android 9 이후)
- DEV 9의 'iOS 하지 않음'을 대체: ASC에서 1.0.4가 아직 심사 중이면 새 버전을 만들 수 없으니 **중단 후 보고**(회수는 사용자 지시가 있을 때만). 가능하면 `eas build -p ios --profile production --non-interactive`(로컬 자격증명, NAS에서만) → submit에 ASC 키 경로·ID·Issuer를 임시로 넣어 `eas submit -p ios --non-interactive` 후 `git checkout eas.json` → 4개 언어 메타데이터(store.config.json)·스크린샷(DESIGN 3)·앱 개인정보 라벨 갱신 → 심사 제출. 빌드 ID·런타임 기록, push.
### DOCS 5 — 방침·라벨 추가분 (DOCS 4 다음, 한국어 원문 포함 4개 언어)
- 개인정보처리방침 추가: 광고 동의 관리(UMP·Google, EEA·영국 GDPR 법적 근거·정보주체 권리·국외 이전), 기기 언어(push_tokens.locale), 돌봄 공간 시간대(care_spaces.time_zone), 시행일. `docs/policy-drafts/*` 갱신 + `store/ios/app-privacy.md`·`store/android/data-safety.md` 반영 여부 판단 기록. ASC 심사 메모(`store/ios/review-notes.md`)에 EEA 동의 화면 설명.
- D4 실배포: QA PASS 후 마스터가 web-docs-ops에 `docs/policy-drafts/`를 넘겨 `/gatjidolbom/{privacy,terms,delete-account}` ko 갱신 + en/ja/es 페이지 배포(스토어 제출 전에 끝낸다).
### DESIGN 4 · QA 4
- DESIGN 4: '광고 개인정보 옵션'·'공간 시간대' 행 4개 언어 잘림, 동의 폼이 BootSplash·온보딩 위에 겹치지 않는지, 광고 없을 때 빈 칸 0.
- QA 4: EEA 디버그 지역에서 동의 전 광고 요청 0·동의 후 배너, 비EEA는 폼 없음, 타임아웃에도 부팅 진행. verify:sql 통과, notifyLogic 시간대·DST·locale null→ko 테스트, 옛 클라이언트 `register_push_token` 호출 호환. 원격 적용 뒤 cron succeeded·Edge 200.

## 실행 순서 · 파일 겹침 (갱신)
1단계 병렬(진행 중): DEV 1~8 ‖ DOCS 1·2·4 — 겹침 없음. 사용자: 표시 이름 확정, AdMob GDPR 메시지 콘솔 작업.
2단계: DEV 1b → DEV 2b 코드(둘 다 `src/**`라 1단계 DEV 뒤 순차) ‖ DOCS 3 → DOCS 5(`src/i18n/locales` 값은 DEV 1b·2b 새 키 추가 뒤 검토) → DESIGN 1~4 → QA(1~4).
3단계(QA PASS 후 순차): DEV 2b 원격 ① SQL ② Edge → D4 정책 배포(web-docs-ops) → DEV 9 Android AAB·수동 업로드 → DEV 9b iOS 빌드·심사 제출 → push. 남은 미승인 항목 없음(Production OTA는 이번 범위 밖).
