-- 0006: Supabase 무료 플랜 7일 비활동 일시 정지 방지용 keep-alive. PostgREST RPC 로 실제 DB 쿼리를 발생시킨다. 멱등.
-- 테이블을 읽지 않고 현재 시각만 돌려주므로 민감 데이터는 노출되지 않는다.
create or replace function public.keepalive_ping()
returns timestamptz language sql security invoker as $$ select now(); $$;
revoke all on function public.keepalive_ping() from public;
grant execute on function public.keepalive_ping() to anon, authenticated;
