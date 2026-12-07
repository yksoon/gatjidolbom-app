-- 같이돌봄 초기 스키마. 모든 테이블 RLS: 같은 space 의 구성원만 읽고 쓴다 (auth.uid() 기반).
create extension if not exists pgcrypto;

create table public.care_spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan_tier text not null default 'free' check (plan_tier in ('free','paid')),
  ads_removed boolean not null default false,
  archive_retention_days integer not null default 30,
  subscription_expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.space_members (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.care_spaces(id) on delete cascade,
  user_id uuid not null,
  display_name text not null,
  role text not null default 'parent' check (role in ('parent','caregiver')),
  push_token text,
  joined_at timestamptz not null default now(),
  unique (space_id, user_id)
);

create table public.task_weights (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.care_spaces(id) on delete cascade,
  category text not null check (category in ('feeding','nap','medicine','outing','hygiene','other')),
  time_slot text not null check (time_slot in ('weekday_day','weekday_evening','night','weekend','all')),
  weight numeric(4,2) not null default 1.00,
  updated_by uuid,
  updated_at timestamptz not null default now(),
  unique (space_id, category, time_slot)
);

create table public.schedule_items (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.care_spaces(id) on delete cascade,
  title text not null,
  category text not null check (category in ('feeding','nap','medicine','outing','hygiene','other')),
  schedule_type text not null check (schedule_type in ('recurring','one_off')),
  scheduled_time time,
  scheduled_date date,
  recurrence_days smallint[],  -- 0=일 .. 6=토
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.checkin_logs (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.care_spaces(id) on delete cascade,
  schedule_item_id uuid references public.schedule_items(id) on delete set null,
  actor_user_id uuid not null,
  category text not null check (category in ('feeding','nap','medicine','outing','hygiene','other')),
  time_slot text not null check (time_slot in ('weekday_day','weekday_evening','night','weekend')),
  checked_at timestamptz not null default now(),
  note text,
  reaction text check (reaction in ('thanks','heart','night_hug')),
  applied_weight numeric(4,2) not null default 1.00
);

create index idx_space_members_user on public.space_members (user_id);
create index idx_task_weights_space on public.task_weights (space_id);
create index idx_schedule_items_space on public.schedule_items (space_id, is_active);
create index idx_checkin_logs_space_time on public.checkin_logs (space_id, checked_at desc);
create index idx_checkin_logs_item on public.checkin_logs (schedule_item_id);

-- 소속 확인 헬퍼 (RLS 재귀 방지를 위해 security definer)
create or replace function public.is_space_member(p_space uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.space_members m where m.space_id = p_space and m.user_id = auth.uid());
$$;

-- 새 가족 공간 생성: care_spaces 에는 직접 insert 정책을 두지 않고 이 함수로만 만든다.
create or replace function public.create_care_space(p_name text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into public.care_spaces (name) values (p_name) returning id into v_id;
  insert into public.space_members (space_id, user_id, display_name, role)
    values (v_id, auth.uid(), p_display_name, 'parent');
  return v_id;
end $$;

alter table public.care_spaces enable row level security;
alter table public.space_members enable row level security;
alter table public.task_weights enable row level security;
alter table public.schedule_items enable row level security;
alter table public.checkin_logs enable row level security;

create policy care_spaces_select on public.care_spaces for select using (public.is_space_member(id));
create policy care_spaces_update on public.care_spaces for update using (public.is_space_member(id)) with check (public.is_space_member(id));

create policy space_members_select on public.space_members for select using (public.is_space_member(space_id));
create policy space_members_update_self on public.space_members for update using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_space_member(space_id));
create policy space_members_delete_self on public.space_members for delete using (user_id = auth.uid());

create policy task_weights_all on public.task_weights for all using (public.is_space_member(space_id)) with check (public.is_space_member(space_id));
create policy schedule_items_all on public.schedule_items for all using (public.is_space_member(space_id)) with check (public.is_space_member(space_id));
create policy checkin_logs_all on public.checkin_logs for all using (public.is_space_member(space_id)) with check (public.is_space_member(space_id));

revoke all on function public.create_care_space(text, text) from public, anon;
grant execute on function public.create_care_space(text, text) to authenticated;
