-- 0014: 일정 '시간대 창'(이 시간 사이에 하면 돼요). 멱등.
-- window_minutes: null = 정시(창 없음). 값이 있으면 창의 끝 = scheduled_time + window_minutes (자정을 넘으면 다음 날).
-- 알림(schedule-notify)은 계속 시작 시각 기준이다. RLS·정책·Realtime 변경 없음(기존 테이블 정책이 새 컬럼에도 적용).
alter table public.schedule_items
  add column if not exists window_minutes smallint null
  check (window_minutes is null or window_minutes between 15 and 360);
