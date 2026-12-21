# SPEC: 1.0.6 iOS 사용자 대상 1.1.0 업데이트 안내 카드 (UpdateNoticeCard, 2026-12-21)

## Goal & Release Type
iOS 1.1.0이 App Store에 출시됨(READY_FOR_SALE). 아직 1.0.6(iOS 런타임 b326f6b1)을 쓰는 사용자에게만 오늘 탭 상단에 업데이트 안내 카드를 보여 준다.
Android 1.0.6(24346269)·1.1.0 런타임(main, 61485f07/6ad8ff7c)에는 절대 들어가지 않는다. `[배포 유형: JS-OTA (iOS만, 1.0.6 런타임 전용)]` · 빌드 없음 · SQL/Edge 없음

## [DEV] Tasks (gatjidolbom-dev, 필수)
- **작업 위치:** main 아님. `cd /projects/gatjidolbom-app && git worktree add /projects/gatjidolbom-app-106 -b ota/1.0.6 v1.0.6`(v1.0.6 = 7e50316, 실행 전 `git rev-parse v1.0.6^{commit}`로 확인). 워크트리에서 `npm ci`(package.json·lock 수정 금지), 메인의 `.env`를 복사(커밋 금지). 먼저 `npx expo-updates fingerprint:generate --platform ios` 최상위 hash가 b326f6b1로 시작하는지 확인 후 착수(다르면 중단·보고). graphify는 워크트리에서 `graphify update .` 후 `graphify query "PushPromptCard TodayScreen"`으로 위치 확인.
- **수정 금지:** app.json, package.json, 루트 .gitignore, plugins/, fingerprint.config.js(없어야 정상), 네이티브 패키지 추가.
- **신규 `src/lib/updateNotice.ts`(순수 로직+저장):**
  - 상수 `APP_STORE_URL = 'https://apps.apple.com/app/id6843891942'`, 저장 키 `gatjidolbom.updateNotice.v1`(AsyncStorage, 값 = 닫은 날짜 `YYYY-MM-DD` 기기 로컬).
  - `shouldShowUpdateNotice({ os, appVersion, dismissedOn, today })`: `os==='ios'` && appVersion이 `1.0.`으로 시작(expo-application `nativeApplicationVersion`, null이면 false) && dismissedOn !== today → true. 웹·Android는 항상 false.
  - `loadDismissedOn()` / `dismissToday(today)`: AsyncStorage 오류는 삼키고 load는 null 반환(카드 노출 쪽으로 폴백하지 말고 오류 시 표시 안 함 = 비침습 우선).
- **신규 `src/hooks/useUpdateNotice.ts`:** 마운트 시 load → `{ visible, openStore, dismiss }`. `openStore`: `Linking.openURL(APP_STORE_URL)`(실패 무시, 카드 유지). `dismiss`: 즉시 visible=false 후 `dismissToday` 저장. 오늘 날짜는 기존 날짜 유틸(공간 시간대 아님, 기기 로컬 dateKey)로.
- **신규 `src/components/UpdateNoticeCard.tsx`:** 제목·본문·버튼 2개(주 버튼 '업데이트하러 가기', 보조 텍스트 버튼 '나중에'). `useThemedStyles(makeStyles)` 토큰만, 하드코딩 색 금지. accessibilityRole button, 터치 영역 44pt 이상. testID `update-notice`, `update-notice-open`, `update-notice-later`.
- **`src/app/(tabs)/index.tsx`:** 오늘 탭 스크롤 콘텐츠 최상단(PushPromptCard·초대 안내보다 위)에 `{visible && <UpdateNoticeCard …/>}` 1개. 배너 영역·체크인 버튼과 무관한 위치, 레이아웃 분할(aside) 시 메인 열에만.
- **i18n `src/i18n/locales/{ko,en,ja,es}.json`:** `updateNotice.title/body/open/later` — 문구는 `docs/welcome-and-notice-copy-1.1.0.md` 2절 확정본 그대로(ko "새 버전이 나왔어요" / en "A new version is out" / ja "新しいバージョンが出ました" / es "Hay una nueva versión"). 키 누락 테스트 통과 필수.
- **테스트 `__tests__/updateNotice.test.ts(x)`:** ios+1.0.6+미닫음 → true / android·web → false / 1.1.0 → false / 오늘 닫음 → false, 어제 닫음 → true / 저장 오류 시 false / 카드 렌더·'나중에' 탭 후 사라짐·'업데이트' 탭 시 Linking.openURL(APP_STORE_URL) 호출.

## [DESIGN] Tasks (호출 불필요 — 기존 카드 톤 재사용)
- PushPromptCard와 같은 카드 스타일(card/cardWarm 바탕, border, radius) 재사용. 경고색·빨강·모달·딤·자동 팝업 금지, 중립 톤 아이콘(선택: 화살표/새로고침 Ionicons) 1개.
- 광고 비침범: 카드는 스크롤 콘텐츠 상단, 배너(최하단)와 거리 유지. 체크인 버튼과 같은 행에 두지 않음.
- 라이트/다크 대비 4.5:1(theme 토큰 사용 시 자동 충족). 320pt·글자 1.3x에서 버튼 줄바꿈 허용(잘림 금지).

## [QA] Acceptance Criteria (gatjidolbom-qa, 워크트리 `/projects/gatjidolbom-app-106`에서)
1. 검증 4종 통과: `npx tsc --noEmit`, `npx expo lint`, `npm test`(테스트 수 보고), `npx expo export --platform web --output-dir /tmp/gdb106-web`(후 삭제). SQL 변경 없음 → verify:sql 생략.
2. fingerprint 불변: `npx expo-updates fingerprint:generate --platform ios` 최상위 hash가 b326f6b1… 과 **정확히 일치**(다르면 FAIL). `git diff v1.0.6 --stat`에 app.json·package.json·package-lock·plugins/ 없음.
3. 회귀·정책: 웹 export 번들에서 카드 미표시(os 가드), 하드코딩 색 스캔 0건, 4개 언어 키 동일, 기존 오늘 탭 테스트(cardLayout 등)·뱃지·DonePulse 테스트 전부 통과. main(1.1.0) 브랜치에는 변경 0건(`git -C /projects/gatjidolbom-app status`로 확인).

## 배포 단계 (QA PASS 후 gatjidolbom-dev, 사용자 승인 완료)
1. 워크트리에서 커밋(한글): `1.0.6 iOS 사용자용 1.1.0 업데이트 안내 카드 추가`.
2. 워크트리에서 iOS 전용 OTA: `eas update --channel production --environment production --platform ios --message "[1.0.6] 1.1.0 업데이트 안내 카드(iOS)" --non-interactive` → 출력의 런타임이 b326f6b1인지 확인, 그룹 ID 기록. `--platform android`/all 금지.
3. `git tag -f -a v1.0.6 -m "v1.0.6: iOS 23/b326f6b1, Android vc10/24346269, 1.1.0 안내 OTA(iOS)"` (새 커밋) → `git push origin ota/1.0.6` + `git push -f origin v1.0.6`.
4. 워크트리는 유지(Android 정식 출시 후 Android 안내 OTA 재사용 가능). 메인 PROGRESS.md에 그룹 ID·커밋·태그 기록.

## [DOCS] Tasks
- 해당 없음. 개인정보 수집 항목 변동 없음(기기 로컬 날짜 1개만 저장, 서버 전송 없음) → 개인정보처리방침 갱신 불필요.
