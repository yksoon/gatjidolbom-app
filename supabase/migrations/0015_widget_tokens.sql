-- 0015: 홈 화면 위젯 전용 토큰. 위젯은 앱 로그인 세션 대신 '완료만 할 수 있는' 토큰을 쓴다.
-- 개인정보 영향: 토큰의 SHA-256 해시·플랫폼·등록/최근 사용 시각 저장 -> 개인정보처리방침 갱신 필요. 토큰 원문은 저장하지 않는다.
-- 클라이언트는 테이블에 직접 접근할 수 없고(권한 없음), 아래 security definer 함수로만 접근한다. 멱등.

create table if not exists public.widget_tokens (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('ios','android')),
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);
create index if not exists idx_widget_tokens_user on public.widget_tokens (user_id, last_used_at desc);
alter table public.widget_tokens enable row level security;
revoke all on public.widget_tokens from public, anon, authenticated;

-- 토큰 원문 -> 사용자. 90일 미사용이면 만료(null). 하루 1회만 last_used_at 갱신.
create or replace function public._widget_user(p_token text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_hash text; v_user uuid; v_last timestamptz;
begin
  if p_token is null or char_length(p_token) < 32 or char_length(p_token) > 256 then return null; end if;
  v_hash := encode(sha256(convert_to(p_token, 'utf8')), 'hex');
  select user_id, last_used_at into v_user, v_last from public.widget_tokens where token_hash = v_hash;
  if v_user is null then return null; end if;
  if v_last < now() - interval '90 days' then return null; end if;
  if v_last < now() - interval '1 day' then
    update public.widget_tokens set last_used_at = now() where token_hash = v_hash;
  end if;
  return v_user;
end $$;
revoke all on function public._widget_user(text) from public, anon, authenticated;

create or replace function public.register_widget_token(p_hash text, p_platform text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '로그인이 필요해요.' using errcode = '28000'; end if;
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception '올바르지 않은 위젯 토큰이에요.' using errcode = '22023'; end if;
  if p_platform not in ('ios','android') then raise exception '올바르지 않은 플랫폼이에요.' using errcode = '22023'; end if;
  if exists (select 1 from public.widget_tokens where token_hash = p_hash and user_id <> v_uid) then
    raise exception '이미 사용 중인 위젯 토큰이에요.' using errcode = '23505';
  end if;
  -- 90일 지난 본인 행 삭제
  delete from public.widget_tokens where user_id = v_uid and last_used_at < now() - interval '90 days';
  insert into public.widget_tokens (token_hash, user_id, platform) values (p_hash, v_uid, p_platform)
    on conflict (token_hash) do update set last_used_at = now(), platform = excluded.platform;
  -- 사용자당 최근 5개만 유지
  delete from public.widget_tokens where user_id = v_uid and token_hash not in (
    select token_hash from public.widget_tokens where user_id = v_uid order by last_used_at desc, created_at desc limit 5);
end $$;

create or replace function public.revoke_widget_token(p_hash text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요해요.' using errcode = '28000'; end if;
  delete from public.widget_tokens where token_hash = p_hash and user_id = auth.uid();
end $$;

-- 사용자의 공간(없으면 null)과 시간대
create or replace function public._widget_space(p_user uuid, out space_id uuid, out tz text)
language sql stable security definer set search_path = public, pg_temp as $$
  select m.space_id, c.time_zone from public.space_members m join public.care_spaces c on c.id = m.space_id
   where m.user_id = p_user order by m.joined_at limit 1
$$;
revoke all on function public._widget_space(uuid) from public, anon, authenticated;

-- 오늘(공간 시간대) 완료된 일정 id 배열
create or replace function public._widget_done_today(p_space uuid, p_tz text)
returns uuid[] language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(array_agg(distinct l.schedule_item_id), '{}'::uuid[]) from public.checkin_logs l
   where l.space_id = p_space and l.schedule_item_id is not null
     and (l.checked_at at time zone p_tz)::date = (now() at time zone p_tz)::date
$$;
revoke all on function public._widget_done_today(uuid, text) from public, anon, authenticated;

create or replace function public.widget_done_ids(p_token text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid; v_space uuid; v_tz text;
begin
  v_user := public._widget_user(p_token);
  if v_user is null then return jsonb_build_object('status', 'unauthorized'); end if;
  select s.space_id, s.tz into v_space, v_tz from public._widget_space(v_user) s;
  if v_space is null then return jsonb_build_object('status', 'unauthorized'); end if;
  return jsonb_build_object('status', 'ok', 'date', to_char((now() at time zone v_tz)::date, 'YYYY-MM-DD'),
    'done_ids', to_jsonb(public._widget_done_today(v_space, v_tz)));
end $$;

create or replace function public.widget_complete(p_token text, p_item_id uuid, p_date text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid; v_space uuid; v_tz text; v_today date; v_local timestamp; v_item public.schedule_items;
  v_dow int; v_slot text; v_hour int; v_ok boolean;
begin
  v_user := public._widget_user(p_token);
  if v_user is null then return jsonb_build_object('status', 'unauthorized'); end if;
  select s.space_id, s.tz into v_space, v_tz from public._widget_space(v_user) s;
  if v_space is null then return jsonb_build_object('status', 'unauthorized'); end if;
  v_local := now() at time zone v_tz; v_today := v_local::date;
  if p_date is null or p_date !~ '^\d{4}-\d{2}-\d{2}$' or p_date::date <> v_today then return jsonb_build_object('status', 'stale'); end if;
  -- 공간 소속·활성·오늘 해당 일정 확인 (삭제·쉬는 중·다른 공간·오늘 아님은 구분하지 않고 gone)
  select * into v_item from public.schedule_items where id = p_item_id and space_id = v_space and is_active;
  if not found then return jsonb_build_object('status', 'gone'); end if;
  v_dow := extract(dow from v_today)::int;
  v_ok := case when v_item.schedule_type = 'recurring' then v_dow = any(coalesce(v_item.recurrence_days, '{}')) else v_item.scheduled_date = v_today end;
  if not v_ok then return jsonb_build_object('status', 'gone'); end if;
  -- 연속 탭·동시 요청 방지
  perform pg_advisory_xact_lock(hashtextextended(p_item_id::text || p_date, 0));
  if exists (select 1 from public.checkin_logs l where l.schedule_item_id = p_item_id and (l.checked_at at time zone v_tz)::date = v_today) then
    return jsonb_build_object('status', 'already', 'done_ids', to_jsonb(public._widget_done_today(v_space, v_tz)));
  end if;
  -- resolveTimeSlot 과 같은 규칙(공간 시간대 현재 시각)
  v_hour := extract(hour from v_local)::int;
  v_slot := case when v_hour >= 23 or v_hour < 7 then 'night'
                 when v_dow in (0, 6) then 'weekend'
                 when v_hour < 18 then 'weekday_day' else 'weekday_evening' end;
  insert into public.checkin_logs (space_id, schedule_item_id, actor_user_id, category, time_slot, with_user_ids)
    values (v_space, p_item_id, v_user, v_item.category, v_slot, '{}');
  return jsonb_build_object('status', 'ok', 'done_ids', to_jsonb(public._widget_done_today(v_space, v_tz)));
end $$;

revoke all on function public.register_widget_token(text, text), public.revoke_widget_token(text),
  public.widget_done_ids(text), public.widget_complete(text, uuid, text) from public;
grant execute on function public.register_widget_token(text, text), public.revoke_widget_token(text) to authenticated;
grant execute on function public.widget_done_ids(text), public.widget_complete(text, uuid, text) to anon, authenticated;
