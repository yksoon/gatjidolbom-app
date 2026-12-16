# SPEC: 법규 보완 (예정일 명시적 동의 · EU 배포 제외 · 방침/약관 개정), 2026-12-16
근거: `docs/compliance/2026-12-16-global-legal-review.md` §1·2·4·5·6·7·8. 대상 런타임은 1.0.5(iOS b21cdb43 / Android 1b071bab). 1.0.3·1.0.4로는 백포트하지 않는다(신기능이고, 구버전은 서버 트리거가 막는다).

## Goal & Release Type
출산 예정일(미래 날짜)은 4개 언어 명시적 동의를 받아야만 저장한다(서버 강제, 동의 기록 보관, 철회하면 삭제). EU·영국·스위스 배포를 중단하고, 방침·약관 4개 언어 개정판을 배포한다.
[배포 유형: JS-OTA(1.0.5 런타임, fingerprint 불변 필수) + Edge/SQL-승인필요(0013 원격 적용은 사용자 승인 완료) + 웹(web-docs-ops) + ASC API(territories)] / 개인정보처리방침 갱신 필요: ON(동의 기록이라는 신규 항목, 예정일을 건강 정보로 재분류)

## [DEV] Tasks (gatjidolbom-dev, sonnet)
- 공통: 작업 전 `graphify query`/`explain`/`path`로 관련 코드를 먼저 찾고, 그래프가 가리킨 파일만 연다(키워드: BabyInfoCard, babyBirthDate, BabyDaysLine, supabaseRepository, POLICY_URLS, login). 수정 후 `graphify update .`를 실행한다. `app.json`·`package.json`·`.gitignore`·`plugins/`는 수정하지 않는다(fingerprint 보호).
- D1 원격 조회(읽기 전용, 맨 먼저): Supabase Management API `GET /v1/projects/accsckywjupwnustjtoc`의 `region`을 확인한다(토큰은 `/root/.persist/secrets/supabase-access-token.txt`, 값은 출력 금지). 리전 코드와 국가명을 `docs/compliance/remote-facts.md`(신규, 이 파일만 씀)에 기록해 docs에 넘긴다.
- D2 ASC 배포 국가 제외(승인된 원격 작업): app `6843891942`의 `appAvailabilityV2` → `territoryAvailabilities`에서 32개국을 `available=false`로 PATCH한다. 대상은 EU27(AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE), ISL·LIE·NOR, GBR·CHE다. `availableInNewTerritories`는 현재 값을 유지한다. 실행 전·후 상태(국가 수, 실패한 코드)를 `store/ios/territories.md`(신규)에 남긴다. 실패하면 남은 국가 목록을 기록하고 사용자 수동 작업으로 넘긴다.
- D3 마이그레이션 `supabase/migrations/0013_due_date_consent.sql`(멱등):
  - `care_spaces`에 `due_consent_at timestamptz`, `due_consent_by uuid references auth.users on delete set null`, `due_consent_version text`를 추가한다. 이 컬럼들에는 authenticated update grant를 주지 않는다(0010 grant 목록 유지).
  - 신규 테이블 `due_date_consent_log(id bigserial, space_id uuid not null references care_spaces on delete cascade, user_id uuid references auth.users on delete set null, action text check (action in ('grant','withdraw','auto_clear')), version text, created_at timestamptz default now())`. RLS on, select는 공간 구성원만, insert·update·delete는 클라이언트에 금지(RPC 전용).
  - RPC(security definer, `search_path` 고정, 호출자가 해당 공간 구성원인지 확인, 아니면 `not_member`):
    - `grant_due_date_consent(p_space_id uuid, p_version text)`: consent 3컬럼을 설정하고 log에 'grant'를 남긴다.
    - `withdraw_due_date_consent(p_space_id uuid)`: 공간 기준 오늘보다 미래인 `baby_birth_date`를 null로 바꾸고, consent 3컬럼을 null로, log에 'withdraw'를 남긴다.
  - 트리거 `BEFORE INSERT OR UPDATE OF baby_birth_date ON care_spaces`: `today := (now() at time zone coalesce(new.time_zone,'Asia/Seoul'))::date`로 계산한다. `new.baby_birth_date > today`이고, (INSERT이거나 값이 old와 다를 때) `new.due_consent_at is null`이면 `raise exception 'due_date_consent_required' using errcode='P0001'`로 막는다. 이렇게 하면 구버전 1.0.3·1.0.4와 OTA 전 1.0.5 내장 번들이 동의 없이 미래 날짜를 새로 저장하는 경로가 서버에서 차단된다(구버전에서는 일반 저장 실패로 보인다). 기존 저장값은 건드리지 않는다(같은 값 update는 통과).
  - `src/__tests__` 또는 `verify:sql` PGlite 시나리오를 추가한다: 동의 없이 미래 날짜 저장 거부, 동의 후 허용, 과거 날짜 허용, 철회 시 삭제, 비구성원 RPC 거부, 클라이언트의 consent 컬럼 직접 update 거부.
- D4 클라이언트(`src/` 라우트 밖):
  - `src/domain/types.ts`·`supabaseRepository.ts`·`localMock.ts`에 `dueConsentAt` 매핑과 `grantDueConsent`·`withdrawDueConsent`를 추가한다.
  - `src/domain/dueConsent.ts`(신규, 순수 함수 `needsDueConsent(space, today)`)를 만든다. today는 기존 공간 시간대 유틸(0012)로 계산하고, 상수 `DUE_CONSENT_VERSION='2026-12-16'`를 둔다.
  - 저장 흐름(BabyInfoCard): 미래 날짜이고 동의가 없으면 저장 직전에 `DueConsentSheet`(신규 컴포넌트)를 띄운다. '동의하고 저장'을 누르면 grant RPC 후 update한다. update가 실패해도 동의는 유지하고 오류 토스트를 띄운다. '저장 안 함'을 누르면 날짜 입력을 취소하고 아기 이름만 저장한다.
  - 철회: BabyInfoCard에 동의가 있고 날짜가 미래이면 '예정일 동의 철회'를 보여 준다. ConfirmDialog를 거쳐 withdraw RPC를 호출하고 로컬 상태를 갱신한다(Realtime으로 다른 구성원에게도 반영된다).
  - 기존 사용자: 공간을 불러온 뒤(오늘 탭 진입 때, 1회/세션) `needsDueConsent`가 true면 같은 시트를 '기존 예정일 확인' 모드로 띄운다. 동의하면 grant, '동의 안 함(삭제)'을 누르면 withdraw(날짜 삭제)한다. 시트를 그냥 닫으면 다음 실행 때 다시 묻는다. 로그인·웰컴·온보딩 화면에서는 띄우지 않는다.
  - 오류 매핑: RPC·트리거 오류 `due_date_consent_required`/`not_member`를 i18n 메시지로 바꾼다(한국어 원문을 그대로 노출하지 않는다).
  - i18n ko/en/ja/es(`src/i18n/locales/*.json`) 키: `dueConsent.title/body/agree/decline/existingBody/withdraw/withdrawConfirm/errors.*`. 본문에는 다음을 담는다: 예정일은 임신 사실이 드러나는 건강 관련 정보이고, 이 공간 구성원에게만 보이며 D-N 표시에만 쓴다, 광고·분석에 쓰지 않는다, 언제든 철회할 수 있고 철회하면 즉시 삭제된다, 방침 링크.
  - BabyInfoCard 입력 화면에 메모·투약 건강정보 입력 자제 안내 한 줄을 추가한다(§1).
- D5 로그인 링크·언어별 URL: `src/constants.ts`에 `policyUrl(kind:'privacy'|'terms', lang)`를 추가한다. ko는 `privacy.html`, en·ja·es는 `privacy.<lang>.html`(terms도 같다), 미지원 언어는 en을 쓴다. app.json extra는 ko 기본값으로만 쓰고 수정하지 않는다. `src/app/login.tsx`의 동의 문구를 "계속하면 [이용약관]에 동의하며, 개인정보는 [개인정보처리방침]에 따라 처리됩니다"로 바꾸고 두 링크를 붙인다(Text 중첩, 4개 언어 키, 접근성 role link). 설정 탭의 방침·약관 링크도 `policyUrl`로 교체한다.
- D6 검증: `tsc` → `expo lint` → `npm test`(신규 테스트 포함) → `expo export --platform web` → `npm run verify:sql` → `fingerprint:generate` iOS=b21cdb43·Android=1b071bab 일치. 커밋(한글)은 로컬에서만 하고, 원격 적용·OTA는 QA PASS 뒤 마스터 지시로 진행한다.

## [DESIGN] Tasks
- 호출하지 않는다. DueConsentSheet는 기존 바텀시트·ConfirmDialog 패턴과 `useTheme()` 토큰을 쓴다(dev 담당). 시트·로그인 화면에 배너를 넣지 않는다. 동의 버튼과 거부 버튼은 같은 크기와 시각적 비중으로 만든다(다크 패턴 금지). 기여도 화면과 문구는 바꾸지 않는다.

## [DOCS] Tasks (gatjidolbom-docs, haiku) — 개인정보처리방침 갱신 필요
- 입력: D1의 `docs/compliance/remote-facts.md`(리전). 출력은 `docs/policy-drafts/2026-12-legal/{privacy,terms}.{ko,en,ja,es}.md`(신규 8개)이고, 각 파일은 변경 절만 담은 diff형 초안이다. 시행일은 '배포일'로 둔다.
- 방침 개정 항목:
  - ① 제1조·제5조: 예정일은 건강 관련 정보이며 명시적 동의(GDPR 9(2)(a))로 처리하고, 동의 기록(일시·동의자·문안 버전)을 수집하며, 철회하면 즉시 삭제한다. 보관 기간은 공간 존속 기간으로 한다.
  - ② "EEA·영국·스위스 이용자 추가 고지" 절: 목적별 법적 근거 표(계약 6(1)(b), 정당한 이익 6(1)(f), 동의 6(1)(a)·9(2)(a), 법적 의무 6(1)(c)), 광고 기기 저장·접근은 TCF 동의이며 Google이 독립 관리자임, 권리 전체(열람·정정·삭제·처리제한·이의·이동·동의 철회), 거주국 감독기관 민원권, 자동화된 결정·프로파일링 없음.
  - ③ 국외 이전 표: Supabase(D1 국가), Google, Expo, Apple, Cloudflare(행 추가), 카카오·네이버(한국, EU 적정성 결정 2022/254). 각 행에 보호조치(DPF·SCC·적정성)를 적고, 확인되지 않은 것은 "확인 필요"로 표시해 사용자 검토 목록에 올린다.
  - ④ 최소 연령을 "18세 이상(또는 거주국 성년) 양육자"로 통일하고, '14세 이상 성인' 표기를 삭제한다(국문 PIPA 보충 문장 1줄은 허용).
  - ⑤ 데이터 이동권: 이메일로 요청하면 1개월 안에 JSON으로 제공한다.
  - ⑥ 일본어판: APPI 제28조(이전국 제도 정보는 개인정보보호위원회 자료 링크, 수령자 조치)와 제32조 공표 사항.
- 약관 개정 항목: 이용 연령 18세 이상 조항 신설, 준거법·관할에 소비자 거주국 강행규정·거주국 법원 소송권 단서, 면책에 "생명·신체·건강 침해 및 법률상 배제할 수 없는 책임은 제외" 단서.
- 스토어: `store/compliance-checklist-2026-12.md`(신규)를 만든다.
  - (a) ASC 앱 개인정보: 아기 이름·생일 행(기타 사용자 콘텐츠, 앱 기능, 추적 아니오)과 예정일의 '건강 및 피트니스 > 건강' 재판정 행.
  - (b) Play 데이터 보안: 건강 정보 '예'(예정일, 선택 항목, 앱 기능)와 기존 초안 항목.
  - (c) Play 국가/지역에서 EEA30+UK+CH 제외하는 클릭 경로.
  - (d) DSA 트레이더는 보류(사용자 결정).
  - `store/ios/app-privacy.md`·`store/android/data-safety.md` 표도 같은 내용으로 갱신한다.
- 산출물 경로를 web-docs-ops에 넘긴다. 반영 대상은 `/projects/yksoon.github.io/gatjidolbom/{privacy,terms}{,.en,.ja,.es}.html` 8개와 시행일·개정 이력이다.

## [QA] Acceptance Criteria (gatjidolbom-qa, haiku)
1. 동의 강제: `verify:sql`에서 D3 6개 시나리오가 PASS한다. 앱(LocalMock/Jest)에서 미래 날짜 → 시트 → 동의 시 저장되고, 거부 시 날짜가 저장되지 않으며, 철회 시 날짜 삭제와 log 'withdraw'를 확인한다. 기존 미동의 미래 날짜는 오늘 탭에서 1회 질문하고, 거부하면 삭제된다.
2. 회귀: `tsc`·`expo lint`·`npm test`(수 보고)·web export가 통과하고, fingerprint iOS b21cdb43·Android 1b071bab가 불변이다. 과거 생일만 저장하는 기존 흐름과 BabyDaysLine D-N·만난 지 표시가 그대로다. 로그인·시트에 배너가 없고 하드코딩 색이 없다.
3. 링크·문서: 로그인 화면 4개 언어 문구에 약관·방침 링크가 있고, 각각 해당 언어 URL(ko는 무접미사)로 열린다. 개정 초안 8개 모두에 18세 통일·EEA 절·이전 근거·이동권이 있고, 일본어판에 APPI 28·32조가 있다. '14세 이상 성인' 잔존 0건이다.

## 실행 순서 / 원격 반영
- 순서: dev D1·D2 → (docs ∥ dev D3~D6, 파일이 겹치지 않음: docs는 `docs/policy-drafts/`·`store/`(단 `store/ios/territories.md`는 dev 담당), dev는 `src/`·`supabase/`) → QA → web-docs-ops.
- 원격 반영 순서(마스터 승인 하에):
  1. ASC territories 제외(D2, 즉시)
  2. web-docs-ops 방침·약관 배포(동의 시트의 방침 링크가 새 내용을 가리키도록 먼저)
  3. 0013 원격 적용(Management API, 이후 구버전의 미래 날짜 신규 저장 차단)
  4. 1.0.5 런타임 production OTA(iOS·Android), push
- 후속(별도 승인): 1.0.5 출시 30일 뒤에도 남은 미동의 미래 날짜를 null로 바꾸는 1회 SQL(log 'auto_clear'). 1.0.3·1.0.4에 머문 사용자 대응이다.
