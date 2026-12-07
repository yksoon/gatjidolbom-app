-- 0004: 가입 계정 유형(로그인 공급자) 기록. 멱등.
-- 본인만 읽을 수 있고(가족 구성원도 못 봄), 쓰기는 auth.users 트리거(SECURITY DEFINER)만 한다.

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  auth_provider text not null default 'unknown'
    check (auth_provider in ('apple','google','kakao','naver','email','unknown')),
  providers text[] not null default '{}',
  email text,
  is_private_relay boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;
drop policy if exists "user_profiles_select_own" on public.user_profiles;
create policy "user_profiles_select_own" on public.user_profiles
  for select to authenticated using (user_id = auth.uid());
-- insert/update/delete 정책 없음 = 클라이언트 쓰기 불가 (트리거와 cascade 만)
revoke all on public.user_profiles from anon;
revoke insert, update, delete on public.user_profiles from authenticated;
grant select on public.user_profiles to authenticated;

-- 공급자 계산: 네이버는 Edge Function 이 만든 가상 이메일/메타데이터로 판별
create or replace function public.upsert_user_profile_from_auth(
  p_id uuid, p_email text, p_app jsonb, p_meta jsonb
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_raw text := lower(coalesce(p_app->>'provider', ''));
  v_list text[];
  v_provider text;
  v_synthetic boolean := coalesce(p_email, '') ilike 'naver\_%@naver.gatjidolbom.invalid';
begin
  v_list := coalesce(
    array(select lower(x) from jsonb_array_elements_text(
      case when jsonb_typeof(p_app->'providers') = 'array' then p_app->'providers' else '[]'::jsonb end) x),
    '{}');
  if v_raw <> '' and not (v_raw = any(v_list)) then v_list := array_append(v_list, v_raw); end if;

  if v_synthetic or v_raw = 'naver' or lower(coalesce(p_meta->>'provider', '')) = 'naver' then
    v_provider := 'naver';
    if not ('naver' = any(v_list)) then v_list := array_append(v_list, 'naver'); end if;
  elsif v_raw in ('apple','google','kakao','email') then
    v_provider := v_raw;
  else
    v_provider := 'unknown';
  end if;

  insert into public.user_profiles (user_id, auth_provider, providers, email, is_private_relay)
  values (
    p_id, v_provider, v_list,
    case when v_synthetic then null else p_email end,
    coalesce(p_email, '') ilike '%@privaterelay.appleid.com'
  )
  on conflict (user_id) do update set
    auth_provider = excluded.auth_provider,
    providers = excluded.providers,
    email = excluded.email,
    is_private_relay = excluded.is_private_relay,
    updated_at = now();
end $$;
revoke all on function public.upsert_user_profile_from_auth(uuid, text, jsonb, jsonb) from public, anon, authenticated;

create or replace function public.handle_auth_user_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.upsert_user_profile_from_auth(new.id, new.email, new.raw_app_meta_data, new.raw_user_meta_data);
  return new;
end $$;
revoke all on function public.handle_auth_user_profile() from public, anon, authenticated;

drop trigger if exists on_auth_user_profile on auth.users;
create trigger on_auth_user_profile
  after insert or update of email, raw_app_meta_data, raw_user_meta_data on auth.users
  for each row execute function public.handle_auth_user_profile();

-- 기존 사용자 백필 (멱등)
select public.upsert_user_profile_from_auth(u.id, u.email, u.raw_app_meta_data, u.raw_user_meta_data)
from auth.users u;
