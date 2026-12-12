# SPEC 7차 — 날짜가 바뀌면 앱 아이콘 뱃지 초기화 (2026-12-12)

## Goal & Release Type
KST 자정이 지나면 아이콘 뱃지에 어제 남은 수가 남지 않게 한다. 앱을 열지 않으면 자정에 0, 앱이 켜져 있거나 다시 열리면 즉시 '오늘 남은 할 일' 수로 다시 맞춘다.
원인(코드 확인): 뱃지는 로컬에서만 정한다(`_layout.tsx:75-97` useAppBadge → `badgeCount(schedule, logs, useToday.todayKey)`, background/active 때 강제 적용). 서버 push(notifyLogic.ts:155·218)에는 `badge` 키가 없어서 뱃지를 건드리지 않는다. 그래서 백그라운드에 들어갈 때 쓴 어제 값이 다음날까지 남는다. 보조 버그: `badge.native.ts:3,8`의 모듈 캐시 `last` 때문에 OS 뱃지가 바뀐 뒤 같은 값이면 적용을 건너뛴다.
[배포 유형: JS-OTA] — expo-notifications는 이미 설치돼 있고(scheduleNotificationAsync 사용 중) package.json·app.json·plugins는 바꾸지 않는다. fingerprint는 iOS f9f81864 / Android a5df39f5 그대로여야 한다. SQL·Edge 변경 없음(재배포 불필요). 개인정보 변동 없음. N(1.0.3) 전용이고 1.0.1에는 뱃지 기능이 없어서 백포트하지 않는다.

## 대안 비교 (결정)
- (a) **채택**: iOS에서 다음 KST 자정에 뱃지만 0으로 바꾸는 로컬 예약 알림(알림 문구·소리 없음)을 고정 id로 1개만 걸어 둔다. 앱을 열지 않아도 OS가 지운다. 네트워크·서버 필요 없음.
- (b) 기각: 서버 push의 badge는 push가 올 때만 바뀌어서 자정에 push가 없으면 소용없다. Edge 재배포가 필요하고, 서버가 사용자별 남은 수를 계산하는 비용도 든다.
- (c) 보조로만 사용: 앱을 열거나 복귀할 때 다시 계산한다(아래 DEV 2). 이것만으로는 사용자 불만(열지 않을 때 남아 있음)이 해결되지 않는다.
- 값: 자정 예약은 **0**으로 한다(사용자 요구가 '초기화'이고, 새 날의 수를 미리 띄우면 '안 지워졌다'로 보인다). 앱이 활성일 때는 기존처럼 오늘 남은 할 일 수를 유지한다(오늘 탭 '할 일'과 같은 정의).

## [DEV] Tasks
- 작업 전 `graphify query`/`explain`/`path`로 관련 코드(useAppBadge, attachAppBadge, badgeCount, setAppBadge, configureNotifications, attachAutoRefresh, makeKst)를 먼저 찾고, 그래프가 가리킨 파일만 열 것. 수정 후 `graphify update .`. node_modules·dist·.git·graphify-out은 읽지 않는다.
1. `src/domain/kst.ts`(또는 새 `src/domain/badgeReset.ts`): 순수 함수 `nextKstMidnight(now: Date): Date`를 만든다. autoRefresh.ts:75-76과 같은 계산(addDaysKey+makeKst)이고 +1초는 없다. autoRefresh는 이 함수를 쓰도록 바꿔도 된다(+1000ms 동작은 유지).
2. `src/app/_layout.tsx` useAppBadge: getCount의 날짜는 `useToday.todayKey` 대신 `dateKey(new Date())`로 바꾼다. 자정 직후 background나 active가 autoRefresh의 onDayChange보다 먼저 와도 어제 값을 쓰지 않게 하려는 것이다. 어제 로그는 splitToday가 날짜로 걸러 낸다. apply는 `async (n) => { await setAppBadge(n); await scheduleBadgeReset(n); }`로 한다.
3. `src/native/badge.native.ts`:
   - setAppBadge에서 모듈 캐시 `last`의 조기 return을 지운다. 중복 방지는 createAppBadge에 맡기고, force 적용은 OS 값과 상관없이 항상 반영한다.
   - `scheduleBadgeReset(n)`: iOS만 동작한다(Android는 뱃지 전용 알림이 보이는 알림이 되므로 return). 권한이 없거나 allowsBadge가 false면 return. 먼저 `cancelScheduledNotificationAsync('badge-reset-midnight')`를 부르고 실패는 무시한다. n<=0이면 여기서 끝낸다. 그 외에는 `scheduleNotificationAsync({ identifier: 'badge-reset-midnight', content: { badge: 0, sound: false, data: { type: 'badge_reset' } }, trigger: { type: SchedulableTriggerInputTypes.DATE, date: nextKstMidnight(new Date()) } })`. title·body는 넣지 않는다(문구 없음). 전부 try/catch로 감싸고 실패해도 조용히 넘어간다.
   - `cancelBadgeReset()`: 같은 id를 취소한다. clearAppBadge에서 함께 부른다(로그아웃·세션 정리 경로 `useAuth.ts:68`이 그대로 적용됨).
   - `src/native/badge.ts` 웹 스텁: `scheduleBadgeReset`, `cancelBadgeReset`를 no-op으로 추가한다.
4. `src/native/push.native.ts:14` handleNotification(notification): `data.type === 'badge_reset'`이면 `{ shouldShowBanner:false, shouldShowList:false, shouldPlaySound:false, shouldSetBadge:false }`. 포그라운드에서는 앱이 계산한 값이 우선한다(autoRefresh 자정 타이머 → setTodayKey → b.update). 나머지는 기존 반환값을 바꾸지 않는다.
5. 경우별 동작
   - 포그라운드에서 자정이 지날 때: autoRefresh 자정 타이머 → onDayChange → useToday 구독 → 새 날의 남은 수가 된다(예약 알림 배너·뱃지는 무시).
   - 백그라운드에서 다음날 복귀할 때: 예약 알림이 이미 0으로 만들어 둔 상태다. active 강제 update가 dateKey(now)로 새 날 수를 적용하고, 캐시를 지웠으므로 어제와 같은 값이어도 반영된다. 이어서 resync한다.
   - 앱을 열지 않을 때: 마지막 background에서 예약한 자정 알림이 0으로 만든다. 여러 날이 지나도 0이 유지된다.
   - 오늘 할 일을 다 끝냈을 때(n=0): 예약을 취소하고 0을 유지한다. quickDone의 -1 처리(`notificationResponse.native.ts:13-14`)는 occurrenceDate===오늘일 때만 ok이므로 그대로 둔다.
6. 테스트(jest.setup.ts mock에 `scheduleNotificationAsync`·`cancelScheduledNotificationAsync`·`SchedulableTriggerInputTypes`가 없으면 추가):
   - `nextKstMidnight`: KST 23:59:59 → 다음날 00:00 KST, 00:00:00 → 그 다음 자정, UTC 15:00 경계.
   - badge.native: n>0이면 id 'badge-reset-midnight'·badge 0·DATE 트리거로 예약, n=0이면 cancel만, Android나 권한이 없으면 예약하지 않음, 같은 값으로 두 번 force하면 setBadgeCountAsync도 2회 호출.
   - useAppBadge·getCount: todayKey가 어제로 남아 있어도 dateKey(now) 기준으로 계산.
   - handleNotification: badge_reset이면 배너·소리·뱃지 모두 false.
   - 기존 appBadge·badge·quickDone·autoRefresh 테스트는 계속 통과해야 한다.
7. 완료 조건: `npx tsc --noEmit`, `npx expo lint`, `npm test`(기존 수 + 신규), `npx expo export --platform web --output-dir /tmp/gdb-web-check`(확인 후 삭제), `npx expo-updates fingerprint:generate --platform ios` 최상위 hash = f9f818647e541c388ec48371e57f1fbfa96afd4e(Android a5df39f5 유지). verify:sql은 해당 없음.

## [DESIGN] Tasks
- 해당 없음(UI 변경 없음). 예약 알림에는 문구·소리가 없어서 사용자에게 보이는 알림이 늘지 않는다(알림 피로 없음). 광고 영향 없음.

## [DOCS] Tasks
- 해당 없음(새 수집 항목 없음. 로컬 예약 알림은 기기 안에서만 처리. 개인정보처리방침 갱신 불필요).

## [QA] Acceptance Criteria
1. 검증 4종 통과 + fingerprint iOS f9f81864 / Android a5df39f5가 같다. package.json·app.json·plugins diff 0건, supabase/ diff 0건.
2. 기능: 테스트로 자정 예약(id·badge 0·KST 자정 Date), n=0 취소, 어제 todayKey로 남아 있어도 dateKey(now) 기준 계산, 같은 값 강제 재적용, badge_reset 포그라운드 비표시를 확인한다. 실기기 확인 항목: 뱃지 2 상태로 백그라운드 → 자정 이후 0, 열면 새 날 수.
3. 회귀: 로그아웃 시 뱃지 0과 예약 취소, 일정·완료 push 표시와 '완료' 액션(schedule_done) 동작 불변, quickDone 뒤 -1, 웹은 no-op(크래시 없음), 하드코딩 색·NSUserTrackingUsageDescription 0건.

---
이전(구현 완료, 미커밋·이번 OTA에 함께 포함): SPEC 6차 캘린더 '함께 완료' 표시(doneWho·DoneWhoLine·MonthGrid 함께 점) + 오늘 탭 광고 주석·'완료 알림' 용어 정리, JS-OTA, 개인정보 변동 없음.
