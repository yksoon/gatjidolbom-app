-- 0008: 플랜 컬럼 잠금. 결제가 없는 출시 시점에 클라이언트(authenticated)가 plan_tier 등을 직접 바꿔
-- 무료 한도(양육자 2명, 30일 기록, 광고)를 우회하지 못하게 한다. 이후 변경은 service_role(결제 검증 서버·관리 SQL)만 가능.
-- 멱등: 여러 번 실행해도 같은 결과.
revoke update on public.care_spaces from authenticated;
revoke update on public.care_spaces from anon;
grant update (name) on public.care_spaces to authenticated;
