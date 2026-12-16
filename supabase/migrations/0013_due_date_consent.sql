-- 0013: 출산 예정일(미래 날짜) 명시적 동의. 멱등.
-- 개인정보 영향: 동의 기록(care_spaces.due_consent_*·due_date_consent_log) 신규 저장, 예정일을 건강 관련 정보로 재분류 -> 개인정보처리방침 갱신 필요.

alter table public.care_spaces add column if not exists due_consent_at timestamptz;
alter table public.care_spaces add column if not exists due_consent_by uuid references auth.users on delete set null;
alter table public.care_spaces add column if not exists due_consent_version text;
-- authenticated update grant 는 0010(name, baby_name, baby_birth_date)을 유지한다: 동의 컬럼은 RPC(security definer)로만 바뀐다.

create table if not exists public.due_date_consent_log (
  id bigserial primary key,
  space_id uuid not null references public.care_spaces on delete cascade,
  user_id uuid references auth.users on delete set null,
  action text not null check (action in ('grant', 'withdraw', 'auto_clear')),
  version text,
  created_at timestamptz not null default now()
);
create index if not exists due_date_consent_log_space_idx on public.due_date_consent_log (space_id, created_at);
alter table public.due_date_consent_log enable row level security;
drop policy if exists due_date_consent_log_select on public.due_date_consent_log;
create policy due_date_consent_log_select on public.due_date_consent_log for select to authenticated
  using (public.is_space_member(space_id));
revoke all on public.due_date_consent_log from anon, authenticated;
grant select on public.due_date_consent_log to authenticated;

create or replace function public.grant_due_date_consent(p_space_id uuid, p_version text)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.space_members where space_id = p_space_id and user_id = v_uid) then
    raise exception 'not_member' using errcode = 'P0001';
  end if;
  update public.care_spaces set due_consent_at = now(), due_consent_by = v_uid, due_consent_version = nullif(btrim(p_version), '') where id = p_space_id;
  insert into public.due_date_consent_log (space_id, user_id, action, version) values (p_space_id, v_uid, 'grant', nullif(btrim(p_version), ''));
end $$;

create or replace function public.withdraw_due_date_consent(p_space_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_tz text;
  v_ver text;
begin
  if v_uid is null or not exists (select 1 from public.space_members where space_id = p_space_id and user_id = v_uid) then
    raise exception 'not_member' using errcode = 'P0001';
  end if;
  select coalesce(time_zone, 'Asia/Seoul'), due_consent_version into v_tz, v_ver from public.care_spaces where id = p_space_id;
  update public.care_spaces
     set baby_birth_date = case when baby_birth_date > (now() at time zone v_tz)::date then null else baby_birth_date end,
         due_consent_at = null, due_consent_by = null, due_consent_version = null
   where id = p_space_id;
  insert into public.due_date_consent_log (space_id, user_id, action, version) values (p_space_id, v_uid, 'withdraw', v_ver);
end $$;

revoke all on function public.grant_due_date_consent(uuid, text) from public, anon;
revoke all on function public.withdraw_due_date_consent(uuid) from public, anon;
grant execute on function public.grant_due_date_consent(uuid, text) to authenticated;
grant execute on function public.withdraw_due_date_consent(uuid) to authenticated;

-- 동의 없는 미래 날짜의 새 저장(INSERT 또는 값 변경)을 막는다. 기존 저장값은 건드리지 않는다(같은 값 update 통과).
create or replace function public.care_spaces_due_consent_guard()
returns trigger language plpgsql set search_path = public as $$
declare v_today date;
begin
  if new.baby_birth_date is null then return new; end if;
  v_today := (now() at time zone coalesce(new.time_zone, 'Asia/Seoul'))::date;
  if new.baby_birth_date > v_today
     and (tg_op = 'INSERT' or new.baby_birth_date is distinct from old.baby_birth_date)
     and new.due_consent_at is null then
    raise exception 'due_date_consent_required' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists care_spaces_due_consent_guard on public.care_spaces;
create trigger care_spaces_due_consent_guard before insert or update of baby_birth_date on public.care_spaces
  for each row execute function public.care_spaces_due_consent_guard();
