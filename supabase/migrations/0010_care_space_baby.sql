-- 0010: 공간 단위 아기 이름·생년월일(출산 예정일 허용). 구성원 누구나 수정(기존 care_spaces_update RLS).
-- 0008의 plan 컬럼 잠금은 유지: 갱신 가능 컬럼은 name, baby_name, baby_birth_date 뿐. 멱등.
alter table public.care_spaces add column if not exists baby_name text;
alter table public.care_spaces add column if not exists baby_birth_date date;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'care_spaces_baby_name_len') then
    alter table public.care_spaces add constraint care_spaces_baby_name_len check (baby_name is null or char_length(baby_name) <= 20);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'care_spaces_baby_birth_range') then
    alter table public.care_spaces add constraint care_spaces_baby_birth_range
      check (baby_birth_date is null or (baby_birth_date >= date '2000-01-01' and baby_birth_date <= current_date + 300));
  end if;
end $$;
revoke update on public.care_spaces from authenticated;
revoke update on public.care_spaces from anon;
grant update (name, baby_name, baby_birth_date) on public.care_spaces to authenticated;
