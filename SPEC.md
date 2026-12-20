# SPEC — 앱 아이콘 뱃지 정책 재설계 ('지금 할 일'만 센다) (2026-12-20)

## Goal & Release Type
뱃지 숫자를 "오늘 전체 미완료"에서 "**시작 시각이 지났는데 아직 아무도 완료하지 않은 오늘 일정 수**"로 바꾸고, 생기는 조건과 없어지는 조건을 코드로 고정한다.
원인: `src/domain/badge.ts` badgeCount = `splitToday().pending.length` → 저녁·밤 일정까지 미리 세고(예: 8), 앱이 꺼져 있으면 배우자 완료·시간 경과가 반영되지 않는다. 서버 푸시에는 badge 필드가 없다(notifyLogic.ts), 즉 숫자는 앱이 마지막으로 백그라운드로 갈 때 정한 값이다.
[배포 유형: JS-OTA] — expo-notifications 기존 API만 사용, app.json·패키지·SQL·Edge 변경 없음(1.0.6 런타임 iOS b326f6b1 / Android 24346269, fingerprint 불변 확인 필수). 1.0.5 백포트 없음(정책 변경=신기능). 개인정보 수집 항목 변동 없음.

## 사용자 결정 필요 — 확정(2026-12-20): D1·D2·D3 모두 ★ 권장안 확정 (DEV는 ★로 구현)
- D1 놓친 일정 유지 기간: ★자정까지 계속 셈(오늘 탭 '할 일'과 일치) / 대안: 창 종료(window 없으면 시작+60분) 지나면 뱃지에서 제외.
- D2 단일 진실 원천: ★1단계 로컬 계산+로컬 예약(OTA, 원격 배포 0) / 2단계(선택): schedule-notify·checkin-notify 푸시에 서버 계산 badge 포함 → Edge 재배포 '사용자 승인 대기'. 2단계 도입 시 로컬 단계 예약(아래 ③)은 끈다(이중 원천 금지).
- D3 설정 토글 '앱 아이콘 숫자 표시'(기기 AsyncStorage `gatjidolbom.badge.v1`, 기본 켜짐): ★추가 / 대안: 미추가.

## [DEV] Tasks
1. `src/domain/badge.ts`: `badgeCount(schedule, logs, todayKey, nowHHmm)` = `splitToday(...).pending.filter(i => i.scheduled_time <= nowHHmm).length`, 0..99(BADGE_MAX 유지). 추가 `badgeSteps(schedule, logs, todayKey, nowHHmm): {at:'HH:mm', count}[]` = 아직 시작 전인 미완료 일정의 시작 시각마다 누적 예상값(같은 시각 병합, 최대 20개). nowHHmm은 dateKey와 같은 KST 기준(`src/domain/kst.ts` kstParts, `timeLabel`).
2. `src/app/_layout.tsx` useAppBadge: getCount에 `timeLabel(new Date())` 전달. 앱 active 동안 60초 간격 재계산(값 바뀔 때만 apply, background 진입 시 interval 해제). `live`가 false로 바뀌면(공간 나감·세션 없음) `clearAppBadge()`.
3. `src/native/badge.native.ts`: `scheduleBadgeSteps(steps)` 신설(iOS만) — 기존 `badge-step-*` 예약 전부 취소 후 각 단계 시각에 `{badge: count, sound:false, data:{type:'badge_step'}}` DATE 트리거 예약(본문 없음, 자정 reset과 동일 방식). apply = setAppBadge(n) → scheduleBadgeSteps → scheduleBadgeReset(n 또는 마지막 단계>0이면 예약). 권한 없음·allowsBadge false면 전부 건너뜀.
4. `src/native/push.native.ts` handleNotification: `badge_step`도 badge_reset처럼 전부 false(포그라운드에선 JS 재계산이 담당).
5. 감소 경로: (a) 완료·미완료 되돌리기·Realtime 로그 수신 → useApp 구독으로 즉시 재계산(현행 유지) (b) `src/lib/quickDone.ts`(알림 '완료' 액션, 앱 미실행) 성공 시 `max(0, getBadgeCountAsync()-1)` 적용, 단계 예약 재생성은 다음 앱 활성화 때 (c) 자정: 기존 scheduleBadgeReset 유지 (d) 로그아웃/세션정리: 기존 clearAppBadge 유지.
6. 알림 정리(iOS·Android 공통, `src/native/badge.native.ts` `dismissStaleNotifications(doneIds, todayKey)`): 앱 active 진입 시·완료 시 `getPresentedNotificationsAsync()`에서 data.type==='schedule'이고 (itemId∈완료 또는 occurrenceDate≠오늘)인 것, data.type==='checkin' 전부를 dismiss. Android 런처 숫자(트레이 알림 수 기반)를 실제 할 일과 맞추는 유일한 수단. Android는 단계 예약 금지(빈 알림 노출).
7. D3: `src/store/useBadgePref.ts`(신규) + 끄면 clearAppBadge·예약 취소, 켜면 즉시 update(true).
8. 테스트: `src/__tests__/badge.test.ts`(시각 전 일정 제외, 정각 포함, 완료 제외, 99 상한, 단계 병합·20개 상한), `badgeReset.test.ts`(단계 예약 id·badge 값·Android 미예약·badge_step 핸들러), dismiss 필터 테스트, 토글 테스트.
예외: 모든 알림 API 실패는 삼킨다(뱃지 실패가 앱 흐름을 막지 않음). 권한 팝업은 절대 띄우지 않는다.

## [DESIGN] Tasks
- `src/components/NotificationSettingsCard.tsx`: D3 토글 1행 + 보조 문구 "시작 시간이 지났는데 아직 안 한 돌봄만 숫자로 보여 줘요". locales 4종(ko/en/ja/es) 키 추가. 누가 안 했는지 표시 금지(공정성: 숫자는 '우리 할 일', 개인 귀속 없음). 배너·체크인 버튼 배치 불변, 바텀시트·설정 카드 안 광고 금지 준수.

## [DOCS] Tasks
- 해당 없음(개인정보 변동 없음). 다음 스토어 릴리즈 노트에 "앱 아이콘 숫자는 지금 할 일만" 한 줄 후보로 PROGRESS에 메모.

## [QA] Acceptance Criteria
1. 오늘 일정 9개 중 시작 지난 2개(1개 완료) + 미래 7개 → 뱃지 1. 미래 일정 시작 시각이 지나면 앱을 열지 않아도(iOS) 숫자 +1, 앱 열면 즉시 정확한 값.
2. 배우자가 완료(Realtime) 또는 알림 '완료' 액션 → 숫자 감소, 완료한 일정의 알림은 알림센터/트레이에서 사라짐. 자정·로그아웃·공간 나감·토글 off → 0, 예약 전부 취소.
3. 회귀: tsc·lint·test·web export 통과, fingerprint iOS b326f6b1 / Android 24346269 동일, 오늘 탭 '할 일' 목록·nextId·푸시 알림 발송 불변, 웹은 no-op.
