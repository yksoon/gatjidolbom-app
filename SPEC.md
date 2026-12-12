# SPEC 5차 — iOS 일정 알림에서 바로 '완료' (알림 액션 빠른 체크인) (2026-12-12)

## Goal & Release Type
iOS에서 '다음 일정' 원격 푸시(schedule-notify)를 길게 누르거나 펼치면 '완료' 버튼이 보이고, 누르면 앱을 열지 않고 '나 혼자 완료'로 기록된다.
실패·판단 불가 시 앱을 열어 오늘 탭에서 처리. 신기능이라 N(1.0.3 런타임 f9f81864) 전용, N-1(1.0.1) 백포트 없음. Android·웹은 동작 불변.
[배포 유형: JS-OTA + Edge-승인필요] — 새 네이티브 패키지·플러그인·app.json 변경 없음(expo-notifications 기존 JS API만) → fingerprint 불변·OTA 가능. schedule-notify 페이로드 변경 → Edge 재배포 사용자 승인 대기. 배포 순서 무관(구앱+신서버=버튼 없음, 신앱+구서버=버튼 없음).

## [DEV] Tasks
0. 작업 전 `graphify query "planScheduleNotifications"`·`"configureNotifications"`·`"addCheckin"`·`"splitToday"`(+`explain`/`path`)로 관련 코드를 먼저 찾고 그래프가 가리킨 파일만 열 것. 수정 후 `graphify update .`. node_modules·dist·.git·graphify-out 읽기 금지.
1. 서버 `supabase/functions/_shared/notifyLogic.ts`: `PushMessage`에 `categoryId?: string` 추가. `planScheduleNotifications` 메시지에 `categoryId: 'schedule_done'`, data에 `occurrenceDate: key.occurrence_date` 추가(기존 type/itemId 유지). checkin 알림은 변경 없음. `schedule-notify/index.ts`는 수정 불필요(그대로 sendPush) — `_shared/expoPush.ts` sendPush가 필드를 걸러내지 않는지만 확인. 배포 명령은 실행 금지(승인 대기).
2. 카테고리 등록 `src/native/push.native.ts` `configureNotifications()`: `Platform.OS==='ios'`일 때만 `setNotificationCategoryAsync('schedule_done', [{ identifier:'done', buttonTitle:'완료', options:{ opensAppToForeground: QUICK_DONE_OPENS_APP, isAuthenticationRequired:true } }])` (catch 무시). 식별자에 ':'·'-' 금지. Android는 등록하지 않음 → 버튼 미노출, 회귀 없음. 상수 `QUICK_DONE_OPENS_APP=false`는 `src/config/features.ts`에 두어 실기기에서 백그라운드 처리 불안정 시 OTA로 true 전환 가능하게.
3. 응답 처리 신규 `src/lib/quickDone.ts`(순수 로직, 웹 안전·네이티브 import 없음) + `src/native/notificationResponse(.native).ts`(웹 스텁 no-op).
   - 리스너는 컴포넌트가 아닌 모듈 최상위에서 1회 등록(백그라운드 기동 시 화면 마운트 없이도 동작): `addNotificationResponseReceivedListener` + 포그라운드 진입/부팅 완료 시 `getLastNotificationResponseAsync()` 1회 → 처리 후 `clearLastNotificationResponseAsync()`. `_layout.tsx` usePushSync에서 import만 해 등록 보장.
   - 중복 처리 방지: `request.identifier+actionIdentifier`를 AsyncStorage `gatjidolbom.quickdone.v1`(최근 50개)에 기록, 이미 있으면 무시. 동시 실행은 single-flight.
   - data 추출: `content.data` → 없으면 `trigger.payload`(iOS 원격) 폴백. `type!=='schedule'`/itemId 없음 → 무시.
   - 분기: actionIdentifier `'done'` → quickDone 실행. 기본 탭(`DEFAULT_ACTION_IDENTIFIER`) → 세션 있으면 `router.push('/(tabs)')`(라우트 가드 우선, 무세션이면 가드가 처리).
4. `quickDone(itemId, occurrenceDate)` 흐름(전체 8초 타임아웃):
   ① `supabase.auth.getSession()`(필요 시 refresh) → 세션 없음/오류 → 실패 피드백 'open'. 백그라운드에서는 signOut 정리 금지(판정은 다음 부팅 sessionCheck에 맡김).
   ② `occurrenceDate !== dateKey(now)`(KST, 예: 23:45의 내일 일정 10분 전 알림) → 'open' 폴백(기록 안 함).
   ③ `schedule_items` id로 조회(RLS로 소속 검증) → 없음·`is_active=false` → 'gone'.
   ④ 같은 itemId·같은 KST 날짜 완료 기록 존재 여부 조회(판정은 `src/domain/today.ts` splitToday와 동일 기준을 공유 함수로 추출해 재사용) → 있으면 'already'(insert 안 함).
   ⑤ insert: `supabaseRepository.addCheckin`의 행 구성(checkinMeta·task_weights·time_slot·applied_weight)을 `insertCheckinRow(client, spaceId, NewCheckin)`로 추출해 양쪽이 공용(로직 분기 금지). `actor_user_id=session.user.id`, `with_user_ids:[]`(나 혼자 완료 — 함께 완료는 구성원 선택 UI가 필요하므로 앱에서만), note null, at now. checkin-notify 트리거는 기존대로 상대에게 발송.
   ⑥ 결과 처리: 'ok' → 뱃지 `getBadgeCountAsync()-1`(0 하한, 권한 없으면 생략, `setAppBadge` 재사용), `useApp.getState().ready`면 `resync()`. 결과별 로컬 알림 피드백(`scheduleNotificationAsync`, trigger null, categoryId 없음): ok "'{제목}' 완료했어요" / already "이미 완료된 일정이에요" / gone "지금은 없는 일정이에요" / open·오류 "완료하지 못했어요. 앱에서 확인해 주세요". 앱이 포그라운드면 로컬 알림 대신 기존 토스트/햅틱 사용 가능.
   - LocalMock 모드(supabase 미설정)는 no-op 'open'.
5. 테스트(Jest, `src/__tests__/quickDone.test.ts`, `notifyLogic.test.ts` 보강): categoryId·occurrenceDate 포함, checkin 메시지엔 categoryId 없음 / ok·already·gone·무세션·날짜불일치·타임아웃 분기 / 같은 응답 2회 → insert 1회 / 웹 스텁이 expo-notifications를 import하지 않음 / jest.setup의 expo-notifications 목에 setNotificationCategoryAsync·getLastNotificationResponseAsync·clearLastNotificationResponseAsync·addNotificationResponseReceivedListener 추가.
6. 검증: `npx tsc --noEmit`, `npx expo lint`, `npm test`(수 보고), `npx expo export --platform web --output-dir /tmp/gdb-web`(후 삭제), `npx expo-updates fingerprint:generate --platform ios` hash = f9f81864… 일치 확인. SQL 변경 없음(verify:sql 불필요).

## [DESIGN] Tasks (DEV와 파일 겹치지 않음 → 병렬 가능)
- 문구 확정: 액션 버튼 '완료'(‘체크인’ 금지), 피드백 4종(위 4-⑥) 톤 검수 — 경쟁·평가 표현 금지, 상대 비교 없음.
- `NotificationSettingsCard`(설정 탭) iOS에서만 한 줄 안내: "일정 알림을 길게 누르면 바로 완료할 수 있어요". 색은 useTheme 토큰만, 라이트/다크 대비 4.5:1.
- 광고 비침범: 이번 기능은 알림·설정 카드만 다루며 배너 위치·간격 변경 없음, 피드백 토스트가 배너와 겹치지 않는지 확인.

## [QA] Acceptance Criteria
1. 검증 4종 + fingerprint iOS f9f81864 일치, 웹 번들에 expo-notifications 네이티브 호출 없음, 문구 스캔('체크인' UI 노출 0, 순위/우승 표현 0, NSUserTrackingUsageDescription 없음).
2. 단위: 같은 알림 응답 중복 수신 시 insert 1회, 이미 완료된 일정은 'already'로 기록 없음, 무세션·날짜 불일치는 기록 없이 'open' 폴백, 함께 완료 미사용(with_user_ids=[]).
3. 회귀: 일반 알림 탭·오늘 탭 '완료'/'미완료'·함께 완료·뱃지·checkin-notify 문구 기존과 동일, Android는 카테고리 미등록(버튼 없음). 실기기(승인 후 OTA·Edge 배포 뒤) 체크리스트: 앱 실행 중/백그라운드/종료 상태 각각 '완료' → 오늘 탭 반영·상대 알림 수신; 종료 상태 실패 시 QUICK_DONE_OPENS_APP=true OTA 전환 보고.
