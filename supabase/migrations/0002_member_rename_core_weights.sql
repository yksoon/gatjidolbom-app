-- 0002: 같은 가족 구성원끼리 양육자 호칭(display_name) 수정 허용 + 투약 기본 가중치.
-- 리액션 enum(thanks/heart/night_hug)은 그대로 두고 앱 라벨만 변경(heart=고마워, thanks=최고, night_hug=야간 수고했어).

-- 기존: 본인 행만 수정 가능 -> 같은 space 구성원이면 서로의 호칭을 정할 수 있게 한다 (RLS 유지).
drop policy if exists space_members_update_self on public.space_members;
create policy space_members_update_same_space on public.space_members
  for update using (public.is_space_member(space_id)) with check (public.is_space_member(space_id));

-- 이미 있는 가족 공간에 투약·아플 때 집중 케어 기본값(x1.2)을 채운다. 사용자가 정한 값이 있으면 건드리지 않는다.
insert into public.task_weights (space_id, category, time_slot, weight)
select id, 'medicine', 'all', 1.20 from public.care_spaces
on conflict (space_id, category, time_slot) do nothing;
