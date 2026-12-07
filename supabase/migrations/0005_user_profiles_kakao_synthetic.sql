-- 0005: 카카오 가상 이메일(kakao_<id>@kakao.gatjidolbom.invalid)을 'kakao' 로 판별하고 email 컬럼에는 저장하지 않는다. 멱등.
create or replace function public.upsert_user_profile_from_auth(
  p_id uuid, p_email text, p_app jsonb, p_meta jsonb
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_raw text := lower(coalesce(p_app->>'provider', ''));
  v_meta text := lower(coalesce(p_meta->>'provider', ''));
  v_list text[];
  v_provider text;
  v_naver boolean := coalesce(p_email, '') ilike 'naver\_%@naver.gatjidolbom.invalid';
  v_kakao boolean := coalesce(p_email, '') ilike 'kakao\_%@kakao.gatjidolbom.invalid';
begin
  v_list := coalesce(
    array(select lower(x) from jsonb_array_elements_text(
      case when jsonb_typeof(p_app->'providers') = 'array' then p_app->'providers' else '[]'::jsonb end) x),
    '{}');
  if v_raw <> '' and not (v_raw = any(v_list)) then v_list := array_append(v_list, v_raw); end if;

  if v_naver or v_raw = 'naver' or v_meta = 'naver' then
    v_provider := 'naver';
    if not ('naver' = any(v_list)) then v_list := array_append(v_list, 'naver'); end if;
  elsif v_kakao or v_raw = 'kakao' or v_meta = 'kakao' then
    v_provider := 'kakao';
    if not ('kakao' = any(v_list)) then v_list := array_append(v_list, 'kakao'); end if;
  elsif v_raw in ('apple','google','email') then
    v_provider := v_raw;
  else
    v_provider := 'unknown';
  end if;

  insert into public.user_profiles (user_id, auth_provider, providers, email, is_private_relay)
  values (
    p_id, v_provider, v_list,
    case when v_naver or v_kakao then null else p_email end,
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
