-- 원격 전용 (PGlite 검증 제외): pg_cron / pg_net / Vault 가 필요하다. 0007_push_notifications.sql 적용 후, SQL Editor 에서 실행.
-- service_role 키는 어디에도 넣지 않는다. 공유 시크릿(NOTIFY_CRON_SECRET)만 Vault 와 함수 secret 에 같은 값으로 둔다.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 1) Vault 시크릿 등록 (아래 두 줄은 <...> 를 실제 값으로 바꿔 한 번만 실행. 이 파일을 값이 채워진 채로 커밋하지 않는다)
--    select vault.create_secret('<NOTIFY_CRON_SECRET 과 같은 값>', 'notify_cron_secret');
--    select vault.create_secret('https://<PROJECT_REF>.supabase.co/functions/v1', 'notify_functions_url');

-- 2) 함수 호출 헬퍼 (Vault 에서 URL·시크릿을 읽는다)
create or replace function public.call_notify_function(p_name text, p_body jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'notify_functions_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'notify_cron_secret';
  if v_url is null or v_secret is null then
    raise warning 'notify secrets are not configured';
    return;
  end if;
  perform net.http_post(
    url := v_url || '/' || p_name,
    headers := jsonb_build_object('content-type', 'application/json', 'x-notify-secret', v_secret),
    body := p_body,
    timeout_milliseconds := 5000
  );
end $$;
revoke all on function public.call_notify_function(text, jsonb) from public, anon, authenticated;

-- 3) 일정 알림: 매분 schedule-notify 호출 (재등록 시 중복 방지)
select cron.unschedule('schedule-notify') where exists (select 1 from cron.job where jobname = 'schedule-notify');
select cron.schedule('schedule-notify', '* * * * *', $$select public.call_notify_function('schedule-notify')$$);

-- 4) 체크인 알림: checkin_logs INSERT 후 checkin-notify 호출. 알림 실패가 체크인 저장을 막지 않도록 예외를 삼킨다.
create or replace function public.trg_notify_checkin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    perform public.call_notify_function('checkin-notify', jsonb_build_object('checkin_id', new.id));
  exception when others then
    raise warning 'checkin notify skipped: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function public.trg_notify_checkin() from public, anon, authenticated;
drop trigger if exists notify_checkin_after_insert on public.checkin_logs;
create trigger notify_checkin_after_insert after insert on public.checkin_logs
  for each row execute function public.trg_notify_checkin();
