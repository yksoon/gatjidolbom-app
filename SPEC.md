# SPEC — 일정 '시간대 창'(이 시간 사이에 하면 돼요) (2026-12-20)

## Goal & Release Type
캘린더 일정의 '길이'를 정확한 시작~종료가 아니라 '이 시간 사이에 하면 되는 창'으로 바꿔 저장하고, 오늘 탭·캘린더 목록에 `13:00~14:00 사이`로 보여 준다.
현재 길이는 저장되지 않는 화면 안내용 값(ScheduleSheet.tsx:45)이라 재해석할 데이터가 없다. 새 nullable 컬럼이 필요하다. 기존 일정은 null(정시)로 그대로 보인다.
[배포 유형: Edge/SQL-승인필요 + JS-OTA] 0014 원격 적용(사용자 승인) 후 production OTA. fingerprint 불변(1.0.6 iOS b326f6b1 / Android 24346269), 네이티브 빌드 없음, 1.0.5 백포트 없음(신기능)

## [DEV] Tasks (gatjidolbom-dev, sonnet, 먼저 실행)
- 작업 전 `graphify query "ScheduleSheet window duration"`, `graphify explain "ScheduleItem"`으로 위치를 확인하고, 그래프가 가리킨 파일만 연다. 수정 후 `graphify update .`
- SQL `supabase/migrations/0014_schedule_time_window.sql`: `alter table public.schedule_items add column if not exists window_minutes smallint null check (window_minutes is null or window_minutes between 15 and 360);` 주석: null = 정시(창 없음), 끝 = 시작 + window_minutes. RLS·정책·Realtime 변경 없음. Edge(schedule-notify)는 시작 시각 기준 그대로라 재배포하지 않는다.
- 타입: `src/domain/types.ts` ScheduleItem에 `window_minutes?: number | null` 추가. `src/data/repository.ts` NewSchedule에 `window_minutes: number | null`, SchedulePatch Pick에 `'window_minutes'` 추가.
- 데이터: supabaseRepository snapshot에서 `window_minutes: s.window_minutes ?? null`로 정규화. addSchedule/updateSchedule는 그대로(필드가 포함됨). 방어: insert/update 오류가 컬럼 없음(PostgREST `PGRST204` 또는 메시지에 `window_minutes`)이면 그 필드를 빼고 1회 재시도하고 `[diag]` 로그를 남긴다(SQL 적용 전 OTA 사고 대비). localMock·migrate.ts는 없으면 null로 보정. realtime.ts normSchedule에도 `?? null`.
- 도메인 신규 `src/domain/timeWindow.ts`(라우트 밖):
  `windowEnd(item) → {time, nextDay} | null`(기존 `endOf` 재사용, null·0이면 null)
  `formatWindow(item) → string`: 창 있으면 `t('schedule.windowRange',{start,end})`(nextDay면 `schedule.windowRangeNextDay`), 없으면 시작 시각 그대로. 표기는 기존 카드와 같은 24h `HH:mm`.
  `isInWindow(item, nowHHmm) → boolean`(순수): 창이 없으면 false. 시작 ≤ now < 끝이면 true. 끝이 자정을 넘으면 now ≥ 시작 또는 now < 끝(다음 날 부분)으로 판정한다. 단, 오늘 날짜 키의 일정만 넘기므로 어제 시작해 자정을 넘긴 창은 대상이 아니다. now는 공간 시간대(오늘 탭이 쓰는 기준과 같은 `key`·시각 함수)의 'HH:mm'으로 받는다.
- 사용자 결정(2026-12-20): 새 일정 기본값은 '정시(창 없음)'로 한다. 알림은 지금처럼 시작 시각에만 보내고 Edge 재배포는 없다. '지금 하면 좋아요' 표시는 이번 범위에 포함한다.
- 지금 하면 좋아요(로직): `src/hooks/useNowHHmm.ts`(신규)는 공간 시간대 기준 'HH:mm'을 다음 분 경계에 맞춰 1분마다 갱신한다. AppState가 active로 돌아오면 즉시 갱신하고, 언마운트하면 타이머를 정리한다. (tabs)/index.tsx에서 한 번만 호출하고, pending(미완료) 일정에 한해 `inWindow={isInWindow(it, now)}`를 CheckinCard와 타임라인 행(done=false일 때만)에 넘긴다. 완료한 일정·DoneCard에는 넘기지 않는다. i18n 키는 `today.goodTimeNow`('지금 하면 좋아요' / en 'Good time now' / ja '今がちょうどいい時間' / es 'Buen momento ahora'). 정렬·nextId는 바꾸지 않는다.
- `src/components/ScheduleSheet.tsx`: `duration` 상태 → `windowMin: number | null`, 초기값 `item?.window_minutes ?? null`(신규 기본 = 정시, null). 칩 맨 앞에 '정시'(null) 추가, 나머지 DURATION_MAIN/MORE 유지. save()의 onSave에 `window_minutes: windowMin` 포함. 기존 '종료(자동)' 줄 → `null`이면 `calendar.windowNone`('정시에 알려 드려요'), 값이 있으면 `calendar.windowHint`('오후 1:00 ~ 오후 2:00 사이에 하면 돼요', 12h formatTimeKo, 자정 넘으면 '다음 날'). 라벨 `calendar.start`→'언제부터', `calendar.length`→'여유 시간'.
- `src/app/(tabs)/calendar.tsx:140` updateSchedule 패치에 `window_minutes: n.window_minutes` 추가.
- 표시 교체(`it.scheduled_time` → `formatWindow(it)`): CheckinCard.tsx:37, ScheduleRow.tsx:44, (tabs)/index.tsx:117 타임라인. 정렬·nextId·completedItemIds·badge·알림·기여도 통계는 시작 시각 기준 그대로(바꾸지 않는다).
- i18n 4종(ko/en/ja/es) 키: `schedule.windowRange` ko '{{start}}~{{end}} 사이' / en '{{start}}–{{end}}' / ja '{{start}}〜{{end}}の間' / es 'entre {{start}} y {{end}}', `schedule.windowRangeNextDay`(끝에 다음 날 표기), `calendar.windowNone`, `calendar.windowHint`, `calendar.windowHintNextDay`, `calendar.exact`('정시'), 바꾼 라벨 2개. 안 쓰게 된 `calendar.endAuto*` 키는 삭제하고 사용처가 없는지 grep으로 확인.
- 테스트: `timeWindow.test.ts`(null·60분·자정 넘김·4개 언어 키 존재 + isInWindow 경계: 시작 정각 true, 끝 정각 false, 창 없음 false, 23:30+60에서 23:45·00:15 true·00:30 false), useNowHHmm 가짜 타이머 테스트, 오늘 탭 렌더 테스트(창 안 미완료에만 `testID="good-time-<id>"`가 있고 완료한 일정에는 없음), `scheduleSheet.test.tsx` 갱신(정시 칩 기본 선택, dur-60 선택 후 저장 시 window_minutes 60, 수정 모드 초기값 복원, 안내 문구), repository 재시도 분기 단위 테스트, `npm run verify:sql`에 0014가 포함되는지 확인.
- 완료 조건: `npx tsc --noEmit` · `npx expo lint` · `npm test` · `npx expo export --platform web --output-dir /tmp/gdb-web`(확인 후 삭제) · `npm run verify:sql` 전부 통과 + `npx expo-updates fingerprint:generate --platform ios` 최상위 hash가 b326f6b1로 시작(불변). 원격 SQL·OTA·push는 하지 않는다.

## [DESIGN] Tasks (gatjidolbom-design, sonnet, DEV 완료 후 순차 — 같은 파일 수정)
- 대상: `src/components/CheckinCard.tsx`, `src/components/ScheduleRow.tsx`, `src/app/(tabs)/index.tsx` 타임라인, `src/components/ScheduleSheet.tsx` 패널.
- 시간 영역 폭: `13:00~14:00 사이`가 375pt 폭·en/ja/es에서 잘리지 않게 한다. 범위가 길면 2줄(시작~끝 / '사이')을 허용하고 제목 `numberOfLines`는 유지한다. '다음 순서' 강조색(primary)은 범위 전체에 똑같이 적용한다.
- 폼: '여유 시간' 줄 아래 안내 문구를 `textSoft` 14로, 창이 있으면 범위 부분만 primary 700으로 강조한다. '정시' 칩은 다른 칩과 같은 Chip을 쓴다. 색은 `useTheme` 토큰만 쓰고 하드코딩하지 않는다. 라이트·다크 대비는 4.5:1 이상이어야 한다.
- '지금 하면 좋아요'(시각, DEV가 넘긴 `inWindow` prop만 사용): CheckinCard는 시간 옆에 작은 pill을 둔다(accentSoft 바탕 + accentText 12/700, 시계 아이콘 선택). 타임라인 행에는 같은 톤의 점 또는 짧은 라벨을 붙인다. '다음 순서' 배지와 함께 보일 때 겹치거나 줄바꿈으로 깨지지 않게 하고, 정보 위계는 다음 순서 > 지금 하면 좋아요로 둔다. 깜빡임·진동 같은 재촉 연출은 넣지 않는다. accessibilityLabel에 문구를 포함한다.
- 공정성 UX: 창이 끝난 미완료 일정에 '늦음'·'지남' 같은 비난성 표시나 빨간색을 넣지 않는다. 누가 늦었는지 비교하는 표현도 넣지 않는다. 배너 위치는 그대로 두고(Screen banner), 완료 버튼(체크 원 44pt)과 광고가 가까워지지 않게 한다. 바텀시트에는 광고를 넣지 않는다.
- 완료 조건: DEV와 같은 검증 4종(tsc·lint·test·web export)을 통과하고, 웹 프리뷰 375/440 폭 ko·en 화면을 눈으로 확인한다.

## [DOCS] Tasks
- 해당 없음. 수집 개인정보 항목 변동 없음(일정 메타데이터 숫자 1개). 개인정보처리방침 갱신 불필요.

## [QA] Acceptance Criteria (gatjidolbom-qa, haiku)
1. 캘린더에서 '여유 시간 1시간'·시작 13:00으로 저장한 일정이 오늘 탭 카드·타임라인·캘린더 목록에 `13:00~14:00 사이`로 보이고, 다시 열면 1시간 칩이 선택돼 있다. '정시'로 저장한 일정은 `13:00`만 보인다. 23:30+60분은 다음 날 표기가 정상이다.
1-1. 현재 시각이 창 안이고 미완료인 일정에만 오늘 탭 카드·타임라인에 '지금 하면 좋아요'가 보인다. 완료하거나 창이 끝나면(1분 안에) 사라지고, 정시 일정에는 보이지 않는다. isInWindow 경계 단위 테스트가 PASS여야 한다.
2. 회귀: 기존 일정(window_minutes 없음)이 정시로 표시되고, 정렬·'다음 순서'·완료/미완료·뱃지 수·기여도 통계가 바뀌지 않는다. 알림 Edge 코드와 시작 시각 계산에 diff가 없다. 컬럼 없음 오류 재시도 테스트가 통과한다.
3. 검증 스위트(tsc·expo lint·npm test·web export·verify:sql) 전부 PASS, fingerprint 불변(b326f6b1/24346269), 하드코딩 색·비난성 문구('늦', 'late', '遅', 'tarde') 신규 추가 없음, 4개 언어 키 누락 없음.
- 배포 순서(사용자 승인 후): ① 0014 원격 적용(Management API) → ② 커밋·production OTA(1.0.6 런타임만) → ③ push. ①보다 ②가 먼저 나가면 저장 시 재시도 경로로 창 값이 빠진다.
