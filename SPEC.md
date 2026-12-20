# SPEC: 시작 시각이 같을 때 일정 정렬 기준 (2026-12-20)

## Goal & Release Type
시작 시각이 같으면 시각 하나짜리 일정(window_minutes 없음)이 시간 범위 일정보다 먼저 나오게 한다. 예: 피부 약 20:30 → 저녁 취침 20:30~21:00 사이.
오늘 탭(미완료 목록·타임라인·'다음 순서'), 캘린더 목록, MonthGrid, 뱃지, 알림 '완료'가 같은 함수를 쓰므로 정렬 함수 한 곳만 고친다. [배포 유형: JS-OTA] (네이티브·app.json·SQL·Edge 변경 없음, 1.0.6 런타임 b326f6b1/24346269 그대로. 빌드 불필요. 1.0.5 백포트 없음: UX 개선이라 N에만 적용)

## [DEV] Tasks (gatjidolbom-dev 단독)
- 시작 전: `graphify query "itemsForDate compareScheduleItems"`로 위치를 확인한다. 정렬은 `src/domain/schedule.ts:14` `itemsForDate`의 `.sort(scheduled_time.localeCompare)` 한 곳뿐이다(`today.ts` splitToday 등이 이 결과를 그대로 쓴다).
- `src/domain/schedule.ts`에 `export function compareScheduleItems(a, b): number`를 추가한다(Pick<ScheduleItem,'id'|'title'|'scheduled_time'> & { window_minutes?: number|null }). 비교 순서는 아래와 같다.
  1. 시작 시각: `hhmm(scheduled_time)` 문자열 비교. "20:30"과 "20:30:00"이 섞여도 같게 보도록 앞 5자리만 쓴다. badge.ts의 hhmm 헬퍼가 있으면 재사용하고, 없으면 schedule.ts에 작은 헬퍼를 둔다.
  2. 범위 유무: `w = window_minutes ?? 0`, w가 0 이하이거나 null이면 단일 시각이다. 단일 시각이 먼저 온다.
  3. 둘 다 범위면 w가 작은 쪽(먼저 끝나는 일정)이 먼저다. 시작이 같으므로 종료 시각 비교와 결과가 같고, 자정을 넘기는 경우도 안전하다.
  4. 제목 `localeCompare`, 마지막으로 `id` 비교. 렌더할 때마다 순서가 바뀌지 않게 한다.
- `itemsForDate`의 sort를 `.sort(compareScheduleItems)`로 바꾼다. 결과적으로 `today.ts` nextId(다음 순서)는 같은 시각이면 단일 시각 항목이 받는다. 의도된 동작이다.
- `src/data/realtime.ts:47`의 schedule upsert 정렬도 `compareScheduleItems`로 통일한다. 저장 순서만 정하고 화면은 itemsForDate가 다시 정렬하지만 일관성을 위해 바꾼다. `badge.ts:28`(future 목록)은 개수와 시각만 쓰므로 그대로 두어도 된다(바꿔도 무방).
- 테스트는 `src/__tests__/scheduleOrder.test.ts`를 새로 만든다.
  (a) 피부 약 20:30(null)과 저녁 취침 20:30(30)을 어떤 입력 순서로 넣어도 [피부 약, 저녁 취침]이 된다.
  (b) 같은 시작의 범위 60과 30이면 30이 먼저다.
  (c) 시작 시각이 다르면 범위 유무와 상관없이 시각순이다(20:00 범위가 20:30 단일보다 먼저).
  (d) "20:30:00"과 "20:30"이 같은 시각으로 취급된다.
  (e) 모든 기준이 같으면 제목, 그다음 id 순이다.
  (f) splitToday의 nextId가 단일 시각 항목이다.
  기존 store/ux 테스트가 깨지면 기대값이 이 규칙에 맞는지 확인한 뒤 고친다.
- 검증: tsc, expo lint, npm test(테스트 수 보고), web export, `fingerprint:generate --platform ios` hash가 b326f6b1로 시작하는지 확인. 끝나면 `graphify update .`.

## [DESIGN] Tasks
- 해당 없음(UI 변경 없음). 순서만 바뀌고 카드 골격(CardMetaRow)·배지·배너 위치는 그대로다. 광고는 침범하지 않는다.

## [DOCS] Tasks
- 해당 없음. 수집 개인정보 변동이 없어 개인정보처리방침 갱신은 불필요하다.

## [QA] Acceptance Criteria
1. 웹 프리뷰에서 같은 요일에 '피부 약 20:30(정시)'과 '저녁 취침 20:30·30분 범위'를 만들면 캘린더 목록과 오늘 탭(목록·타임라인)에서 피부 약이 위에 있고, '다음 순서' 배지도 피부 약에 붙는다.
2. 회귀: 시작 시각이 다른 일정은 기존처럼 시각순이다. 완료 목록(doneLogs 최신순)과 '지금 하면 좋아요' 배지 동작은 바뀌지 않는다.
3. 검증 스위트(tsc, lint, npm test에 scheduleOrder 신규 포함, web export)가 통과하고, fingerprint가 1.0.6 런타임과 같다(JS-OTA 가능).
