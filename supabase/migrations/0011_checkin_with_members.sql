-- 0011: 함께 완료(공동 체크인). 한 기록에 actor 외 공동 수행자를 with_user_ids 로 담는다.
-- 추가 컬럼(기본값 빈 배열)이라 구버전 앱의 insert/select 에 영향 없음. RLS 정책(checkin_logs_all)은 변경 없음.

alter table public.checkin_logs add column if not exists with_user_ids uuid[] not null default '{}';

alter table public.checkin_logs drop constraint if exists checkin_logs_with_not_actor;
alter table public.checkin_logs add constraint checkin_logs_with_not_actor check (not (actor_user_id = any(with_user_ids)));
alter table public.checkin_logs drop constraint if exists checkin_logs_with_max3;
alter table public.checkin_logs add constraint checkin_logs_with_max3 check (cardinality(with_user_ids) <= 3);

create index if not exists idx_checkin_logs_with on public.checkin_logs using gin (with_user_ids);

-- INSERT/UPDATE: 중복 제거 + (새로 들어온 id 는) 같은 공간 구성원이어야 한다.
create or replace function public.validate_checkin_with()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_bad int;
begin
  new.with_user_ids := coalesce(
    (select array_agg(x order by x) from (select distinct unnest(new.with_user_ids) as x) d), '{}'::uuid[]);
  if cardinality(new.with_user_ids) = 0 then return new; end if;
  if tg_op = 'UPDATE' and new.with_user_ids is not distinct from old.with_user_ids then return new; end if;
  select count(*) into v_bad
    from unnest(new.with_user_ids) u
   where (tg_op = 'INSERT' or not (u = any(old.with_user_ids)))
     and not exists (select 1 from public.space_members m where m.space_id = new.space_id and m.user_id = u);
  if v_bad > 0 then
    raise exception '같은 돌봄 공간의 구성원만 함께한 사람으로 기록할 수 있어요.' using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists trg_validate_checkin_with on public.checkin_logs;
create trigger trg_validate_checkin_with before insert or update on public.checkin_logs
  for each row execute function public.validate_checkin_with();

-- UPDATE 제한: with_user_ids 변경은 actor(추가·삭제) 또는 "본인만 빠지기"만 허용. (서버 권한: auth.uid() null 은 통과)
create or replace function public.restrict_checkin_with_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if new.with_user_ids is not distinct from old.with_user_ids then return new; end if;
  if v_uid is null or v_uid = old.actor_user_id then return new; end if;
  if v_uid = any(old.with_user_ids)
     and not (v_uid = any(new.with_user_ids))
     and new.with_user_ids <@ old.with_user_ids
     and old.with_user_ids <@ (new.with_user_ids || v_uid) then
    return new;
  end if;
  raise exception '함께한 사람 목록은 기록한 사람만 바꾸거나, 본인만 빠질 수 있어요.' using errcode = '42501';
end $$;

drop trigger if exists trg_restrict_checkin_with_update on public.checkin_logs;
create trigger trg_restrict_checkin_with_update before update on public.checkin_logs
  for each row execute function public.restrict_checkin_with_update();

-- 탈퇴: 0003 본문 + 공간이 남을 때 다른 구성원 기록의 공동 수행자 목록에서 본인 제거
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
      update public.checkin_logs set with_user_ids = array_remove(with_user_ids, v_uid)
        where space_id = r.space_id and v_uid = any(with_user_ids);
      update public.task_weights set updated_by = null where space_id = r.space_id and updated_by = v_uid;
      delete from public.space_members where space_id = r.space_id and user_id = v_uid;
    end if;
  end loop;

  delete from auth.users where id = v_uid;
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
revoke all on function public.validate_checkin_with() from public, anon, authenticated;
revoke all on function public.restrict_checkin_with_update() from public, anon, authenticated;
