# SPEC: 1.1.0 개편 2차 — 캘린더→'할 일' 탭, 달력→돌봄 기록, 1.0.6 런타임 분리 (2026-12-20)

## Goal & Release Type
1차 구현은 미커밋 상태(테스트 582개: records.tsx·useDayRecords·RecordRow·loadLogs/ensureLogDays·탭 뱃지·app.json 1.1.0). 이번 추가: 캘린더 탭을 '앞으로의 할 일 관리' 탭으로 바꾸고, 날짜별 달력(기록 있는 날에 점)을 돌봄 기록 탭으로 옮긴다. 1.1.0을 1.0.6과 다른 런타임으로 나누고, 1.0.6에는 업데이트 안내만 보낸다.
[배포 유형: Native-Build(iOS·Android 둘 다, 로컬 빌드) + 출시 후 플랫폼별 1.0.6 안내 JS-OTA | SQL·Edge 없음] 1차 목표 = 8081 웹 프리뷰 시연. **커밋·push·빌드·OTA·스토어 반영은 사용자 승인 전 금지.** 개인정보: 새로 수집하는 항목 없음(달력 점은 기존 checkin_logs.checked_at만 조회) → 개인정보처리방침 갱신 필요 = 아니오.

## [DEV] Tasks (gatjidolbom-dev, 1번. 작업 전 graphify query/explain로 위치 확인, 수정 후 graphify update .)
1. 런타임 분리(핵심): 루트에 `fingerprint.config.js`를 새로 만든다 — `module.exports = { extraSources: [{ type: 'contents', id: 'gatjidolbom-runtime-epoch', contents: '1.1' }] }`.
   - 근거: @expo/fingerprint 0.22(Config.js)가 fingerprint.config.js의 extraSources(type 'contents')를 읽는다. 지금은 app.json version이 해시에 들어가지 않아 1.1.0이어도 b326f6b1/24346269 그대로다.
   - 이 방법은 package.json·.gitignore·네이티브 코드를 건드리지 않고, fingerprint 정책을 유지한 채 런타임만 일부러 나눈다. runtimeVersion 수동 지정이나 appVersion 정책 전환은 금지(네이티브 변경 감지가 사라짐). epoch 값은 스토어 버전 계열을 일부러 나눌 때만 올린다.
   - 확인: `npx expo-updates fingerprint:generate --platform ios/android`의 최상위 hash가 b326f6b1/24346269와 **달라야** 하고, 새 hash를 보고한다. 같은 설정이 eas build(맥북·NAS)와 eas update에 모두 적용되도록 커밋 대상에 넣는다(커밋은 승인 후). v1.0.6 태그 워크트리에는 이 파일이 없으므로 기존 hash가 그대로인지도 확인한다.
2. '할 일' 탭: 라우트 파일은 src/app/(tabs)/calendar.tsx 그대로 둔다(nativeIntent '/calendar' 딥링크·테스트 호환). 로직은 src/hooks/useTodoSections.ts, 표시는 src/components/TodoSection.tsx로 나눈다.
   - 섹션: ① 반복 일정(recurring, is_active, 요일 칩, 시간순) ② 다가오는 날짜 지정 일정(one_off, schedule_date ≥ 오늘, 날짜별 묶음, 지난 것 숨김) ③ 쉬는 중(is_active=false, 기본 접힘).
   - 동작: 상단 '새 할 일' → ScheduleSheet 재사용(one_off 날짜 선택 유지), 행 탭 → 수정, ScheduleRow Switch로 쉬기.
   - **제거:** 주간 스트립·MonthGrid·week-summary·doneByItem·quickLogs·togetherDays·DoneWhoLine 완료 표시, KstNotice 외 30일 안내, calendar.tsx의 logs 의존 전부(이 탭은 ensureLogDays를 부르지 않는다).
   - 분할(aside): 왼쪽 반복 일정, 오른쪽 날짜 지정 일정+쉬는 중.
3. 돌봄 기록 달력(records.tsx): 날짜 바 가운데 날짜를 누르면 MonthGrid가 펼쳐지고 접힌다(기본 접힘).
   - MonthGrid: `marked: Set<string>`·`isDisabled(key)` prop 추가, together prop은 marked로 대체한다.
   - 점 데이터: 새 repo 메서드 `loadLogDates(fromKey, toKeyExcl): Promise<string[]>` — checked_at만 select하고 공간 시간대 dateKey로 바꿔 중복 제거(LocalMock도 같은 시그니처).
   - 캐시: useApp에 `markedMonths: Record<'YYYY-MM', Set<string>|'loading'|'error'>`와 `ensureMonthMarks(month)`를 둔다. 달력을 펼치거나 월을 옮길 때 그 달 범위만 1회 조회한다(historyStart~오늘로 잘라서).
   - Realtime: INSERT는 그 달이 캐시돼 있으면 점을 추가한다. 그날이 'ready'인데 로그가 0건이 되면 점을 지운다. refresh·시간대 변경·signOut 때 markedMonths를 비운다.
   - 날짜를 고르면 달력을 접고 그날 목록을 보여준다(useDayRecords의 기존 지연 로딩). 미래 날짜와 무료 historyStartKey 이전 날짜는 흐리게+선택 불가(판정은 plan.ts canViewDay 한 곳).
4. 탭 순서·이름: 오늘 · 할 일 · 돌봄 기록 · 설정.
   - tabs.calendar → tabs.todo('할 일'/'To-dos'/'やること'/'Pendientes'), 아이콘 'checkbox'/'checkbox-outline'(기록 탭은 1차의 'list' 유지). TabRail·분할 pill도 같게.
   - i18n 4종: 안 쓰게 된 calendar.* 키(prevWeek/nextWeek/weekSummary/separateLogs/hasTogether 등) 삭제, todo.* 섹션 키와 records.calendarToggle·records.hasRecordA11y 추가.
5. 1.0.6 업데이트 유도 OTA(이번엔 설계만. 실행은 플랫폼별 출시 확인 + 사용자 승인 후):
   - 준비: `git worktree add /tmp/gdb-v1.0.6 -b release/1.0.6 v1.0.6`.
   - 화면: src/components/UpdateNoticeCard.tsx를 새로 만들어 오늘 탭 맨 위에 둔다. 닫으면 AsyncStorage `gatjidolbom.updateNotice.v1`에 오늘 dateKey를 저장하고 다음 날 다시 보인다. 광고·완료 버튼과 붙지 않게 한다.
   - 스토어 링크(플랫폼별, Platform.OS로 나눔): iOS `https://apps.apple.com/app/id6843891942`(ascAppId 6843891942). Android `market://details?id=com.yksoon.gatjidolbom`, 열리지 않으면 `https://play.google.com/store/apps/details?id=com.yksoon.gatjidolbom`.
   - 문구: docs/welcome-and-notice-copy-1.1.0.md §2(4개 언어, 1.0.6 locales에 키 추가).
   - 게이트: 검증 4종 통과 + fingerprint가 iOS b326f6b1 / Android 24346269와 **정확히 같을 때만** OTA한다.
   - **실행 순서(플랫폼별, 한쪽씩):**
     - iOS: App Store에서 1.1.0 승인 → 자동 출시(AFTER_APPROVAL)로 실제 공개됐는지 확인 → `eas update --platform ios --channel production --environment production --message "[v1.0.6] 새 버전 안내" --non-interactive`(iOS 1.0.6 런타임에만 감).
     - Android: Play에서 1.1.0 승인·공개 확인 후에만 → 같은 명령에 `--platform android`. 1.0.6은 지금 alpha 트랙뿐이니, 1.1.0이 같은 트랙(또는 프로덕션)에 공개됐는지 먼저 확인한다.
     - `--platform all` 금지. 한쪽만 출시됐을 때 다른 쪽에는 보내지 않는다.
     - 각 OTA 뒤 release/1.0.6 push, v1.0.6 태그를 마지막 OTA 커밋으로 옮기고, 플랫폼별 그룹 ID를 보고한다.
6. 테스트:
   - 새로: fingerprint.config 존재·epoch 값, 할 일 섹션 분류(지난 one_off 숨김·쉬는 중), MonthGrid marked/disabled, ensureMonthMarks 범위 1회 조회·캐시·Realtime 점 추가, 탭 순서.
   - 정리: doneWho/store/scheduleEdit 테스트의 캘린더 완료 표시 케이스는 기록 탭 기준으로 옮기거나 지운다.

## [DESIGN] Tasks (DEV 후 순차: gatjidolbom-uiux 2번 → gatjidolbom-design 3번; calendar.tsx·records.tsx·MonthGrid를 같이 건드림)
- UIUX '할 일' 탭:
  - 섹션 헤더+일정 개수(개수만).
  - 빈 상태: "아직 등록한 할 일이 없어요"+추가 버튼.
  - 다가오는 일정은 날짜 그룹 헤더(오늘/내일/M월 D일 요일)로 묶는다.
  - 쉬는 중은 접힘 상태를 a11y expanded로 알린다. 완료·사람 표시는 없음.
- UIUX 기록 달력:
  - 날짜 텍스트에 펼침 chevron, a11y "달력 펼치기".
  - 펼친 상태의 월 이동 ‹ ›: 시작 달·이번 달에서는 disabled+이유.
  - 라벨: 점 있는 날 "N일, 기록 있음", 선택 불가 날은 accessibilityState disabled. 날짜를 고르면 포커스는 목록 요약으로.
  - 분할: 왼쪽에 달력 항상 펼침, 오른쪽 목록.
- DESIGN:
  - 점: primary 4pt 원(날짜 숫자 아래, 선택일은 onPrimary). 흐린 날은 textSoft+opacity. 점 개수·크기로 양을 나타내지 않는다(비교 금지).
  - 할 일 섹션 카드는 ScheduleRow 톤 유지, 요일 칩은 CardMetaRow 칩 스타일.
  - UpdateNoticeCard(1.0.6): accentSoft 배경+닫기 44pt.
  - 색은 useTheme 토큰만, 다크 대비 4.5:1.
  - 광고 비침범: 배너는 Screen banner 그대로, 펼친 달력·추가 버튼과 붙지 않게 하단 여백 56.

## [DOCS] Tasks (gatjidolbom-docs, DEV와 병렬 가능 — store/·docs/·CLAUDE.md만)
- 스크린샷 계획·캡션·스토어 문구·whats-new/release-notes 1.1.0(4개 언어)에 '할 일' 탭(앞으로의 일정 관리)과 '돌봄 기록 달력(기록 있는 날 점)'을 넣고 '캘린더' 명칭을 정리한다.
- 앱 CLAUDE.md:
  - UX 규칙의 탭 이름(오늘·할 일·돌봄 기록·설정)과 달력 점 월 단위 조회 규칙.
  - OTA 섹션에 런타임 epoch(fingerprint.config.js extraSources) 설명: 스토어 계열을 일부러 나눌 때만 올림, 1.1.0 = epoch 1.1, 1.0.6은 epoch 없음.
  - 1.0.6 안내 OTA는 플랫폼별 스토어 공개 확인 후 해당 플랫폼에만 보낸다는 절차.
- 1.0.6 안내 카드 문구 최종본(4개 언어, 버튼 '업데이트하러 가기'·'나중에').

## [QA] Acceptance Criteria (gatjidolbom-qa, 4번)
1. 검증 스위트(tsc·expo lint·npm test·expo export web) 통과.
   - fingerprint: main(1.1.0)의 iOS/Android hash가 b326f6b1/24346269와 달라야 하고 새 값을 보고한다.
   - 금칙 스캔: 기여도·가중치 잔재 0건, 기록 화면 사람별 수치 없음, calendar.tsx의 logs·ensureLogDays 사용 0건.
2. 할 일 탭:
   - 반복·다가오는 날짜 지정·쉬는 중 분류가 맞고, 지난 one_off는 보이지 않는다.
   - 추가·수정·삭제·쉬기가 동작하고, 완료 표시는 없다.
   - 탭 순서는 오늘·할 일·돌봄 기록·설정(하단 탭·레일·분할 모두).
3. 기록 달력:
   - 펼칠 때 그 달을 1회만 조회(checked_at만)하고, 다시 펼쳐도 재조회하지 않는다.
   - 기록 있는 날에 점이 찍히고, 미래·30일 이전 날짜는 고를 수 없다.
   - 다른 기기에서 완료하면 점과 목록에 반영된다.
   - 회귀: 오늘 탭 완료, 탭 뱃지와 앱 아이콘 뱃지 숫자 일치, 리액션, 배너 위치.
