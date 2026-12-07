-- 0007: 푸시 알림 (Expo Push). 멱등(여러 번 실행해도 안전). pg_cron / pg_net 등록은 원격 전용 supabase/remote/0007_cron.sql 로 분리.
-- 모든 테이블 RLS. 계정 삭제는 auth.users ON DELETE CASCADE 로 함께 정리된다 (delete_my_account 가 auth.users 를 지움).

------------------------------------------------------------------------------
-- 1) push_tokens: 기기 Expo push token. 본인 것만 조회·삭제, 등록은 RPC(register_push_token)로만.
------------------------------------------------------------------------------
create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  platform text not null check (platform in ('ios','android')),
  updated_at timestamptz not null default now()
);
create index if not exists idx_push_tokens_user on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
drop policy if exists push_tokens_select_own on public.push_tokens;
drop policy if exists push_tokens_delete_own on public.push_tokens;
create policy push_tokens_select_own on public.push_tokens for select to authenticated using (user_id = auth.uid());
create policy push_tokens_delete_own on public.push_tokens for delete to authenticated using (user_id = auth.uid());
revoke all on public.push_tokens from anon, authenticated;
grant select, delete on public.push_tokens to authenticated;

-- 같은 기기에서 다른 계정으로 로그인하면 토큰 소유자가 바뀐다 -> RLS 를 우회하는 upsert RPC (소유자는 항상 auth.uid()).
create or replace function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '로그인이 필요해요.' using errcode = '28000'; end if;
  if p_token is null or p_token !~ '^(Expo|Exponent)PushToken\[[^]]+\]$' then
    raise exception '올바르지 않은 푸시 토큰이에요.' using errcode = '22023';
  end if;
  if p_platform not in ('ios','android') then raise exception '올바르지 않은 플랫폼이에요.' using errcode = '22023'; end if;
  insert into public.push_tokens (user_id, token, platform, updated_at)
  values (v_uid, p_token, p_platform, now())
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end $$;
revoke all on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;

------------------------------------------------------------------------------
-- 2) notification_prefs: 사용자별 알림 설정 (일정 알림 / 체크인 알림 따로, 일정은 정시 또는 10분 전)
------------------------------------------------------------------------------
create table if not exists public.notification_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schedule_enabled boolean not null default true,
  schedule_lead_minutes smallint not null default 0 check (schedule_lead_minutes in (0, 10)),
  checkin_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.notification_prefs enable row level security;
drop policy if exists notification_prefs_own on public.notification_prefs;
create policy notification_prefs_own on public.notification_prefs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.notification_prefs from anon, authenticated;
grant select, insert, update on public.notification_prefs to authenticated;

------------------------------------------------------------------------------
-- 3) notification_log: 중복 발송 방지. Edge Function(service role)만 접근 (RLS 켜고 정책 없음 = 클라이언트 전면 차단)
------------------------------------------------------------------------------
create table if not exists public.notification_log (
  id uuid primary key default gen_random_uuid(),
  schedule_item_id uuid not null references public.schedule_items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  occurrence_date date not null,
  kind text not null check (kind in ('schedule_on_time','schedule_lead')),
  sent_at timestamptz not null default now(),
  unique (schedule_item_id, user_id, occurrence_date, kind)
);
create index if not exists idx_notification_log_sent on public.notification_log (sent_at);
alter table public.notification_log enable row level security;
revoke all on public.notification_log from anon, authenticated;
