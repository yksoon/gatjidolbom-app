# SPEC — 설정 초대 코드 [공유] 버튼 (2026-12-19)

## Goal & Release Type
설정 탭 초대 코드 행에 [공유] 버튼을 추가해 상대방에게 앱 소개·코드·다운로드 링크를 한 번에 보낸다(복사 버튼 유지).
네이티브는 RN 내장 `Share`, 웹은 `navigator.share` → 미지원·실패 시 `copyText` 폴백. 새 패키지·app.json 변경 없음. 딥링크 범위 제외.
[배포 유형: JS-OTA] — 1.0.6 런타임(iOS b326f6b1 / Android 24346269) fingerprint 불변 필수. N-1(1.0.5) 백포트 없음(신기능). 빌드 지시 없음.

## [DEV] Tasks
- 작업 전 `graphify query "CopyButton inviteCode copyText"`로 위치 확인 후 해당 파일만 연다. 수정 후 `graphify update .`.
1. `src/lib/inviteShare.ts`(신규, 순수 로직 + 주입형 env — `clipboard.ts`의 `ClipboardEnv` 패턴 그대로)
   - `INVITE_SHARE_URL = POLICY_URLS.home` (`@/constants`, 실제 존재 확인: https://yksoon.github.io/gatjidolbom/). 하드코딩 중복 금지.
   - `buildInviteShareMessage(rawCode: string, url = INVITE_SHARE_URL): string` → `t('settings.shareMessage', { code: formatInviteCode(rawCode), url })`. 결과 trim, 빈 code면 throw 대신 rawCode 그대로.
   - `type ShareResult = 'shared' | 'dismissed' | 'copied' | 'manual'`
   - `interface ShareEnv { isWeb: boolean; nativeShare?: (msg: string) => Promise<{ action: string }>; webShare?: (data: { text: string }) => Promise<void>; copy: (text: string) => Promise<CopyResult> }`
   - `shareInvite(rawCode, env = defaultShareEnv()): Promise<ShareResult>` 분기:
     - 네이티브: `nativeShare(msg)` → action === `Share.dismissedAction` → 'dismissed', 그 외 'shared'. 예외 시 `copy(msg)` 결과 반환.
     - 웹: `webShare` 있으면 호출 → 성공 'shared'; `AbortError`(사용자 취소) → 'dismissed'; 그 외 오류 → `copy(msg)`. `webShare` 없으면 바로 `copy(msg)`.
   - `defaultShareEnv()`: `Platform.OS==='web'`, `nativeShare: (m) => Share.share({ message: m })`(iOS는 message만 — url 필드 별도 금지, 링크 중복 방지), `webShare: navigator.share ? (d) => navigator.share(d) : undefined`, `copy: copyText`.
2. `src/components/ShareButton.tsx`(신규): `Button tone="ghost" icon="share-outline"` label `t('settings.shareInvite')`, testID prop.
   - 결과 'copied' → 2초간 라벨 `t('settings.shareCopied')` + icon checkmark. 'manual' → `CopyButton`과 동일한 수동 복사 모달 재사용(모달 부분을 `CopyButton`에서 `ManualCopyModal`로 추출해 공유, 동작·testID `manual-copy-*` 불변). 'dismissed'/'shared' → 아무 표시 없음. 연타 방지(busy 중 무시).
3. `src/app/(tabs)/settings.tsx` 139-142행: 코드 텍스트 아래(또는 같은 행) `CopyButton` 옆에 `<ShareButton rawCode={rawCode} testID="share-invite" />`. `copy-invite`·`invite-code` testID 유지. 로컬 안내 코드(`LOCAL…`)일 때도 동작(테스트 데이터).
4. i18n `src/i18n/locales/{ko,en,ja,es}.json` `settings`에 3키 추가: `shareInvite`(공유/Share/共有/Compartir), `shareCopied`(공유 문구를 복사했어요 / Message copied / メッセージをコピーしました / Mensaje copiado), `shareMessage`:
   - ko: "같이돌봄에서 함께 육아 기록해요! 초대 코드: {{code}}\n앱 받기: {{url}}"
   - en/ja/es는 같은 구조로 자연스럽게 번역(앱 이름은 각 언어 표기 GatjiCare/いっしょ育児/Crianza Juntos — 기존 locale의 앱 이름 키 값과 일치시킬 것). 보간 문법은 기존 locale 파일 방식 확인 후 동일하게.
5. 테스트 `src/__tests__/inviteShare.test.ts`(신규): ① 메시지에 포맷된 코드·URL 포함(ko/en 1개씩) ② 네이티브 shared/dismissed ③ 네이티브 예외 → copy 폴백 ④ 웹 webShare 성공 / AbortError → dismissed / 기타 오류 → copy ⑤ 웹 webShare 없음 → copy('copied'·'manual' 전달). 기존 clipboard·CopyButton 테스트 회귀 없음.
6. 검증: tsc / expo lint / npm test / web export / `fingerprint:generate --platform ios`·`android` 최상위 hash = b326f6b1… / 24346269… 확인(다르면 중단·보고). package.json·app.json·.gitignore 수정 금지.

## [DESIGN] Tasks
- 호출 불필요(기존 `Button` ghost 재사용). 단, DEV가 버튼 2개로 행이 좁은 폭(375pt)·aside 열에서 줄바꿈 깨지면 코드 텍스트 한 줄 + 아래 버튼 2개 행(`gap 8`, 각 touch.min 이상)으로 배치.
- 공정성/광고 체크: 설정 카드 안 버튼이라 배너(Screen banner, 스크롤 밖)와 무관. 색은 theme 토큰만.

## [DOCS] Tasks
- 개인정보 수집 항목 변동 없음(초대 코드는 기존 데이터, 공유는 OS 시트로 사용자가 직접 전송, 서버 전송·로그 없음) → 방침 갱신 불필요.
- 후속(선택, 이번 범위 밖): 랜딩 https://yksoon.github.io/gatjidolbom/ 에 App Store(https://apps.apple.com/app/id6843891942) 버튼 추가, Play는 프로덕션 출시 후. 다국어 랜딩 없음 → web-docs-ops 별도 작업.

## [QA] Acceptance Criteria
1. 웹 프리뷰(`navigator.share` 없는 데스크톱 HTTP): [공유] 클릭 시 메시지(소개+`XXXX-XXXX`+URL)가 복사되고 '복사했어요' 안내, 클립보드 불가 시 수동 복사 모달.
2. 단위 테스트 전 분기 통과, 기존 [코드 복사] 버튼·`manual-copy-*` 모달 회귀 없음, 4개 locale 키 누락 없음(locale 키 일치 테스트 통과).
3. fingerprint iOS b326f6b1 / Android 24346269 불변, package.json·app.json 무변경 → OTA 가능 확인. UX 금지사항(하드코딩 색, 배너 인접) 스캔 통과.
