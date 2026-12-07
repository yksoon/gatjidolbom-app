-- 0003: 소셜/이메일 로그인 + 초대 코드 합류 + 회원 탈퇴 + Realtime.
-- 멱등 스크립트 (여러 번 실행해도 안전). 0001, 0002 적용 후 실행한다.
-- 원칙: care_spaces / space_members 에 대한 insert·delete 는 클라이언트에 직접 허용하지 않고 아래 RPC 로만 한다.

------------------------------------------------------------------------------
-- 1) 초대 코드: 8자, 대문자+숫자, 혼동 문자(I, O, 0, 1) 제외
------------------------------------------------------------------------------
create or replace function public.generate_invite_code()
returns text language plpgsql volatile set search_path = public as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32자 (256 % 32 = 0 이라 편향 없음)
  v_code text;
  i int;
begin
  loop
    v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(v_alphabet, 1 + (get_byte(decode(substr(gen_random_uuid()::text, 1, 2), 'hex'), 0) % 32), 1);
    end loop;
    exit when not exists (select 1 from public.care_spaces where invite_code = v_code);
  end loop;
  return v_code;
end $$;

alter table public.care_spaces add column if not exists invite_code text;
update public.care_spaces set invite_code = public.generate_invite_code() where invite_code is null;
alter table public.care_spaces alter column invite_code set default public.generate_invite_code();
alter table public.care_spaces alter column invite_code set not null;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'care_spaces_invite_code_key') then
    alter table public.care_spaces add constraint care_spaces_invite_code_key unique (invite_code);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'care_spaces_invite_code_format') then
    alter table public.care_spaces add constraint care_spaces_invite_code_format check (invite_code ~ '^[A-HJ-NP-Z2-9]{6,8}$');
  end if;
end $$;

------------------------------------------------------------------------------
-- 2) RLS 재설계: 모든 정책이 is_space_member() 헬퍼만 사용 (무한 재귀 방지)
------------------------------------------------------------------------------
-- 파라미터 이름은 0001 과 같아야 create or replace 가 가능하다 (정책이 의존 중).
create or replace function public.is_space_member(p_space uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.space_members m where m.space_id = p_space and m.user_id = auth.uid());
$$;
revoke all on function public.is_space_member(uuid) from public, anon;
grant execute on function public.is_space_member(uuid) to authenticated;

alter table public.care_spaces enable row level security;
alter table public.space_members enable row level security;
alter table public.task_weights enable row level security;
alter table public.schedule_items enable row level security;
alter table public.checkin_logs enable row level security;

-- 0001/0002 에서 만든 정책과 이 파일에서 만들 정책 이름을 모두 drop 후 재생성
drop policy if exists care_spaces_select on public.care_spaces;
drop policy if exists care_spaces_update on public.care_spaces;
drop policy if exists space_members_select on public.space_members;
drop policy if exists space_members_update_self on public.space_members;
drop policy if exists space_members_update_same_space on public.space_members;
drop policy if exists space_members_delete_self on public.space_members;
drop policy if exists task_weights_all on public.task_weights;
drop policy if exists schedule_items_all on public.schedule_items;
drop policy if exists checkin_logs_all on public.checkin_logs;

create policy care_spaces_select on public.care_spaces for select to authenticated
  using (public.is_space_member(id));
create policy care_spaces_update on public.care_spaces for update to authenticated
  using (public.is_space_member(id)) with check (public.is_space_member(id));

create policy space_members_select on public.space_members for select to authenticated
  using (public.is_space_member(space_id));
create policy space_members_update_same_space on public.space_members for update to authenticated
  using (public.is_space_member(space_id)) with check (public.is_space_member(space_id));
create policy space_members_delete_self on public.space_members for delete to authenticated
  using (user_id = auth.uid());

create policy task_weights_all on public.task_weights for all to authenticated
  using (public.is_space_member(space_id)) with check (public.is_space_member(space_id));
create policy schedule_items_all on public.schedule_items for all to authenticated
  using (public.is_space_member(space_id)) with check (public.is_space_member(space_id));
create policy checkin_logs_all on public.checkin_logs for all to authenticated
  using (public.is_space_member(space_id)) with check (public.is_space_member(space_id));

-- 테이블 권한: 비로그인(anon)은 접근 불가, 공간/구성원은 RPC 로만 생성·삭제, 수정 가능한 컬럼 제한
revoke all on public.care_spaces, public.space_members, public.task_weights, public.schedule_items, public.checkin_logs from anon;
revoke insert, delete on public.care_spaces from authenticated;
revoke insert on public.space_members from authenticated;
revoke update on public.care_spaces from authenticated;
-- plan_tier/ads_removed/archive_retention_days 는 개발자 검증용이다. 결제 서버 검증 도입 시 이 컬럼 권한을 제거한다.
grant update (name, plan_tier, ads_removed, archive_retention_days) on public.care_spaces to authenticated;
revoke update on public.space_members from authenticated;
grant update (display_name, push_token) on public.space_members to authenticated;

------------------------------------------------------------------------------
-- 3) RPC
------------------------------------------------------------------------------
-- 0001 의 구버전 생성 함수는 다중 공간 생성이 가능하므로 제거
drop function if exists public.create_care_space(text, text);

create or replace function public.create_care_space_with_owner(p_name text, p_display_name text)
returns public.care_spaces language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_name text := coalesce(nullif(btrim(p_name), ''), '우리 가족');
  v_display text := coalesce(nullif(btrim(p_display_name), ''), '나');
  v_space public.care_spaces;
begin
  if v_uid is null then raise exception '로그인이 필요해요.' using errcode = '28000'; end if;
  if char_length(v_name) > 20 or char_length(v_display) > 12 then
    raise exception '공간 이름은 20자, 호칭은 12자 이내로 적어 주세요.' using errcode = '22023';
  end if;
  if exists (select 1 from public.space_members where user_id = v_uid) then
    raise exception '이미 가족 공간에 속해 있어요.' using errcode = '23505';
  end if;

  insert into public.care_spaces (name) values (v_name) returning * into v_space;
  insert into public.space_members (space_id, user_id, display_name, role) values (v_space.id, v_uid, v_display, 'parent');

  -- 기본 가중치: 야간 x1.5(전 카테고리), 외출 x1.3(전 시간대), 투약 x1.2(전 시간대)
  insert into public.task_weights (space_id, category, time_slot, weight, updated_by) values
    (v_space.id, 'feeding', 'night', 1.50, v_uid),
    (v_space.id, 'nap', 'night', 1.50, v_uid),
    (v_space.id, 'medicine', 'night', 1.50, v_uid),
    (v_space.id, 'hygiene', 'night', 1.50, v_uid),
    (v_space.id, 'other', 'night', 1.50, v_uid),
    (v_space.id, 'outing', 'all', 1.30, v_uid),
    (v_space.id, 'medicine', 'all', 1.20, v_uid);
  return v_space;
end $$;

create or replace function public.join_care_space_by_code(p_code text, p_display_name text)
returns public.care_spaces language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_display text := coalesce(nullif(btrim(p_display_name), ''), '나');
  v_space public.care_spaces;
begin
  if v_uid is null then raise exception '로그인이 필요해요.' using errcode = '28000'; end if;
  if char_length(v_display) > 12 then raise exception '호칭은 12자 이내로 적어 주세요.' using errcode = '22023'; end if;
  if char_length(v_code) < 6 then raise exception '초대 코드를 다시 확인해 주세요.' using errcode = 'P0002'; end if;

  select * into v_space from public.care_spaces where invite_code = v_code for update;
  if not found then raise exception '초대 코드를 찾을 수 없어요. 코드를 다시 확인해 주세요.' using errcode = 'P0002'; end if;

  -- 이미 이 공간 구성원이면 멱등
  if exists (select 1 from public.space_members where space_id = v_space.id and user_id = v_uid) then
    return v_space;
  end if;
  if exists (select 1 from public.space_members where user_id = v_uid) then
    raise exception '이미 다른 가족 공간에 속해 있어요.' using errcode = '23505';
  end if;
  if v_space.plan_tier = 'free'
     and (select count(*) from public.space_members where space_id = v_space.id and role = 'parent') >= 2 then
    raise exception '무료 플랜은 양육자 2명까지 함께할 수 있어요. 이 공간은 이미 가득 찼어요.' using errcode = '53400';
  end if;

  insert into public.space_members (space_id, user_id, display_name, role) values (v_space.id, v_uid, v_display, 'parent');
  return v_space;
end $$;

-- 회원 탈퇴: 본인 멤버십 삭제 -> 혼자 남은 공간은 공간째(cascade) 삭제 -> 공간이 남으면 본인 체크인 기록 삭제
-- (개인정보처리방침: 탈퇴 시 본인이 남긴 기록 삭제) -> auth.users 에서 본인 삭제
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  r record;
begin
  if v_uid is null then raise exception '로그인이 필요해요.' using errcode = '28000'; end if;

  for r in select space_id from public.space_members where user_id = v_uid loop
    if not exists (select 1 from public.space_members where space_id = r.space_id and user_id <> v_uid) then
      delete from public.care_spaces where id = r.space_id;
    else
      delete from public.checkin_logs where space_id = r.space_id and actor_user_id = v_uid;
      update public.task_weights set updated_by = null where space_id = r.space_id and updated_by = v_uid;
      delete from public.space_members where space_id = r.space_id and user_id = v_uid;
    end if;
  end loop;

  delete from auth.users where id = v_uid;
end $$;

revoke all on function public.generate_invite_code() from public, anon, authenticated;
revoke all on function public.create_care_space_with_owner(text, text) from public, anon;
revoke all on function public.join_care_space_by_code(text, text) from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.create_care_space_with_owner(text, text) to authenticated;
grant execute on function public.join_care_space_by_code(text, text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;

------------------------------------------------------------------------------
-- 4) Realtime publication (이미 등록돼 있어도 에러 없음)
------------------------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['checkin_logs', 'task_weights', 'schedule_items', 'space_members', 'care_spaces'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
