-- 0012: 공간 시간대(D1) + 푸시 토큰 언어(D2). 멱등. 옛 클라이언트(1.0.3·1.0.4)의 RPC 호출은 그대로 동작한다.
-- 개인정보 영향: push_tokens.locale(기기 언어 4종 중 하나), care_spaces.time_zone(IANA 시간대 이름) 저장 -> 개인정보처리방침 갱신 필요.

-- 1) care_spaces.time_zone: 기본 Asia/Seoul(기존 공간 호환). 직접 UPDATE 는 막고(컬럼 권한 미부여) RPC 로만 바꾼다.
alter table public.care_spaces add column if not exists time_zone text not null default 'Asia/Seoul';

create or replace function public.is_valid_time_zone(p_tz text)
returns boolean language sql stable set search_path = public, pg_catalog as $$
  select p_tz is not null and char_length(p_tz) <= 64 and exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz)
$$;

-- 2) 공간 생성: 시간대 인자 추가. 같은 이름·다른 시그니처 오버로드는 옛 호출(2인자)을 모호하게 만들므로 이전 버전을 지우고 default null 로 대체한다.
drop function if exists public.create_care_space_with_owner(text, text);
create or replace function public.create_care_space_with_owner(p_name text, p_display_name text, p_time_zone text default null)
returns public.care_spaces language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_name text := coalesce(nullif(btrim(p_name), ''), '우리 가족');
  v_display text := coalesce(nullif(btrim(p_display_name), ''), '나');
  v_tz text := coalesce(nullif(btrim(p_time_zone), ''), 'Asia/Seoul');
  v_space public.care_spaces;
begin
  if v_uid is null then raise exception '로그인이 필요해요.' using errcode = '28000'; end if;
  if char_length(v_name) > 20 or char_length(v_display) > 12 then
    raise exception '공간 이름은 20자, 호칭은 12자 이내로 적어 주세요.' using errcode = '22023';
  end if;
  if not public.is_valid_time_zone(v_tz) then raise exception '올바르지 않은 시간대예요.' using errcode = '22023'; end if;
  if exists (select 1 from public.space_members where user_id = v_uid) then
    raise exception '이미 가족 공간에 속해 있어요.' using errcode = '23505';
  end if;

  insert into public.care_spaces (name, time_zone) values (v_name, v_tz) returning * into v_space;
  insert into public.space_members (space_id, user_id, display_name, role) values (v_space.id, v_uid, v_display, 'parent');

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
revoke all on function public.create_care_space_with_owner(text, text, text) from public, anon;
grant execute on function public.create_care_space_with_owner(text, text, text) to authenticated;

-- 3) 공간 시간대 변경: 소유자(가장 먼저 합류한 구성원)만.
create or replace function public.set_space_time_zone(p_time_zone text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_space uuid;
  v_owner uuid;
  v_tz text := btrim(p_time_zone);
begin
  if v_uid is null then raise exception '로그인이 필요해요.' using errcode = '28000'; end if;
  if not public.is_valid_time_zone(v_tz) then raise exception '올바르지 않은 시간대예요.' using errcode = '22023'; end if;
  select space_id into v_space from public.space_members where user_id = v_uid limit 1;
  if v_space is null then raise exception '가족 공간이 없어요.' using errcode = '42501'; end if;
  select user_id into v_owner from public.space_members where space_id = v_space order by joined_at asc, user_id asc limit 1;
  if v_owner is distinct from v_uid then raise exception '공간을 만든 사람만 시간대를 바꿀 수 있어요.' using errcode = '42501'; end if;
  update public.care_spaces set time_zone = v_tz where id = v_space;
end $$;
revoke all on function public.set_space_time_zone(text) from public, anon;
grant execute on function public.set_space_time_zone(text) to authenticated;

-- 4) push_tokens.locale (ko|en|ja|es, 없으면 null = 옛 클라이언트 -> 서버는 ko 로 발송)
alter table public.push_tokens add column if not exists locale text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'push_tokens_locale_check') then
    alter table public.push_tokens add constraint push_tokens_locale_check check (locale is null or locale in ('ko','en','ja','es'));
  end if;
end $$;

-- 옛 2인자 함수를 지우고 p_locale default null 인 3인자로 대체(2인자 호출도 그대로 동작, 오버로드 모호성 없음).
drop function if exists public.register_push_token(text, text);
create or replace function public.register_push_token(p_token text, p_platform text, p_locale text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '로그인이 필요해요.' using errcode = '28000'; end if;
  if p_token is null or p_token !~ '^(Expo|Exponent)PushToken\[[^]]+\]$' then
    raise exception '올바르지 않은 푸시 토큰이에요.' using errcode = '22023';
  end if;
  if p_platform not in ('ios','android') then raise exception '올바르지 않은 플랫폼이에요.' using errcode = '22023'; end if;
  if p_locale is not null and p_locale not in ('ko','en','ja','es') then raise exception '올바르지 않은 언어예요.' using errcode = '22023'; end if;
  insert into public.push_tokens (user_id, token, platform, locale, updated_at)
  values (v_uid, p_token, p_platform, p_locale, now())
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, locale = excluded.locale, updated_at = now();
end $$;
revoke all on function public.register_push_token(text, text, text) from public, anon;
grant execute on function public.register_push_token(text, text, text) to authenticated;
