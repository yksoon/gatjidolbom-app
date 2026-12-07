-- 개발용 시드. 로컬 supabase(auth.users 에 아래 두 사용자가 있다고 가정)에서만 사용한다.
-- 실제 사용자 UUID 로 바꿔 실행: select auth.users 에서 id 확인 후 치환.
do $$
declare
  v_space uuid := '11111111-1111-1111-1111-111111111111';
  v_mom uuid := '00000000-0000-0000-0000-0000000000a1';
  v_dad uuid := '00000000-0000-0000-0000-0000000000a2';
begin
  insert into public.care_spaces (id, name) values (v_space, '하준이네 가족') on conflict do nothing;
  insert into public.space_members (space_id, user_id, display_name, role) values
    (v_space, v_mom, '엄마', 'parent'), (v_space, v_dad, '아빠', 'parent') on conflict do nothing;

  -- 합의 가중치: 야간 1.5, 외출(등·하원) 1.3, 투약·아플 때 집중 케어 1.2
  insert into public.task_weights (space_id, category, time_slot, weight, updated_by) values
    (v_space, 'feeding', 'night', 1.50, v_mom), (v_space, 'nap', 'night', 1.50, v_mom),
    (v_space, 'medicine', 'night', 1.50, v_mom), (v_space, 'hygiene', 'night', 1.50, v_mom),
    (v_space, 'other', 'night', 1.50, v_mom), (v_space, 'outing', 'all', 1.30, v_dad), (v_space, 'medicine', 'all', 1.20, v_mom)
  on conflict do nothing;

  insert into public.schedule_items (space_id, title, category, schedule_type, scheduled_time, scheduled_date, recurrence_days) values
    (v_space, '아침 이유식', 'feeding', 'recurring', '07:30', null, '{0,1,2,3,4,5,6}'),
    (v_space, '비타민D·유산균', 'medicine', 'recurring', '08:00', null, '{0,1,2,3,4,5,6}'),
    (v_space, '어린이집 등원', 'outing', 'recurring', '08:40', null, '{1,2,3,4,5}'),
    (v_space, '낮잠 재우기', 'nap', 'recurring', '13:00', null, '{0,1,2,3,4,5,6}'),
    (v_space, '어린이집 하원', 'outing', 'recurring', '17:30', null, '{1,2,3,4,5}'),
    (v_space, '목욕·로션', 'hygiene', 'recurring', '20:00', null, '{0,1,2,3,4,5,6}'),
    (v_space, '새벽 수유', 'feeding', 'recurring', '03:30', null, '{0,1,2,3,4,5,6}'),
    (v_space, 'BCG·독감 예방접종', 'medicine', 'one_off', '10:30', current_date + 5, null),
    (v_space, '소아과 정기 검진', 'medicine', 'one_off', '15:00', current_date + 2, null);

  insert into public.checkin_logs (space_id, actor_user_id, category, time_slot, checked_at, note, reaction, applied_weight) values
    (v_space, v_mom, 'feeding', 'night', now() - interval '3 days 4 hours', null, 'night_hug', 1.50),
    (v_space, v_dad, 'outing', 'weekday_day', now() - interval '2 days', '등원 완료', 'thanks', 1.30),
    (v_space, v_dad, 'feeding', 'night', now() - interval '1 day 5 hours', null, 'night_hug', 1.50),
    (v_space, v_mom, 'hygiene', 'weekday_evening', now() - interval '1 day', null, 'heart', 1.00);
end $$;
