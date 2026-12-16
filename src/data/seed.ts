import { addDaysKey, atKey, dateKey, dowOfKey } from '@/domain/kst';
import { resolveTimeSlot } from '@/domain/timeSlot';
import { resolveWeight } from '@/domain/weights';
import type { CareSpace, CheckinLog, Category, Reaction, ScheduleItem, SpaceMember, TaskWeight } from '@/domain/types';
import type { Snapshot } from './repository';
import { DEFAULT_WEIGHT_ROWS } from './defaults';
import { t } from '@/i18n';

export const SPACE_ID = 'space-demo';
export const MOM_ID = 'user-mom';
export const DAD_ID = 'user-dad';
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];

/** 결정적 의사난수 (시드 고정) */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildSeed(now: Date = new Date()): Snapshot {
  const nowIso = now.toISOString();
  const space: CareSpace = {
    id: SPACE_ID,
    name: t('seed.spaceName'),
    plan_tier: 'free',
    ads_removed: false,
    archive_retention_days: 30,
    subscription_expires_at: null,
    created_at: addIso(now, -60),
  };
  const members: SpaceMember[] = [
    { id: 'm-mom', space_id: SPACE_ID, user_id: MOM_ID, display_name: t('common.mom'), role: 'parent', push_token: null, joined_at: space.created_at },
    { id: 'm-dad', space_id: SPACE_ID, user_id: DAD_ID, display_name: t('common.dad'), role: 'parent', push_token: null, joined_at: space.created_at },
  ];
  const weights: TaskWeight[] = DEFAULT_WEIGHT_ROWS.map((r, i) => ({
    id: `w-${i}`, space_id: SPACE_ID, ...r, updated_by: MOM_ID, updated_at: nowIso,
  }));

  const today = dateKey(now);
  const mk = (id: string, title: string, category: Category, time: string, days: number[]): ScheduleItem => ({
    id, space_id: SPACE_ID, title, category, schedule_type: 'recurring', scheduled_time: time,
    scheduled_date: null, recurrence_days: days, is_active: true, created_at: space.created_at,
  });
  const oneOff = (id: string, title: string, category: Category, time: string, date: string): ScheduleItem => ({
    id, space_id: SPACE_ID, title, category, schedule_type: 'one_off', scheduled_time: time,
    scheduled_date: date, recurrence_days: null, is_active: true, created_at: space.created_at,
  });
  const schedule: ScheduleItem[] = [
    mk('s-feed-am', t('seed.feedAm'), 'feeding', '07:30', ALL_DAYS),
    mk('s-med', t('seed.vitamin'), 'medicine', '08:00', ALL_DAYS),
    mk('s-out-am', t('seed.dropOff'), 'outing', '08:40', WEEKDAYS),
    mk('s-nap', t('seed.nap'), 'nap', '13:00', ALL_DAYS),
    mk('s-feed-pm', t('seed.snack'), 'feeding', '16:00', ALL_DAYS),
    mk('s-out-pm', t('seed.pickUp'), 'outing', '17:30', WEEKDAYS),
    mk('s-feed-dinner', t('seed.dinner'), 'feeding', '18:30', ALL_DAYS),
    mk('s-bath', t('seed.bath'), 'hygiene', '20:00', ALL_DAYS),
    mk('s-sleep', t('seed.sleep'), 'nap', '21:00', ALL_DAYS),
    mk('s-feed-night', t('seed.nightFeed'), 'feeding', '23:30', ALL_DAYS),
    mk('s-feed-dawn', t('seed.dawnFeed'), 'feeding', '03:30', ALL_DAYS),
    oneOff('s-vac', t('seed.vaccine'), 'medicine', '10:30', addDaysKey(today, 5)),
    oneOff('s-ped', t('seed.checkup'), 'medicine', '15:00', today),
    oneOff('s-ped-prev', t('seed.coldVisit'), 'medicine', '09:30', addDaysKey(today, -12)),
    oneOff('s-park', t('seed.kidsCafe'), 'outing', '11:00', addDaysKey(today, 3)),
  ];

  const rand = rng(20260101);
  const logs: CheckinLog[] = [];
  const reactionPool: Reaction[] = ['thanks', 'heart'];
  for (let back = 45; back >= 0; back--) {
    const key = addDaysKey(today, -back);
    const dow = dowOfKey(key);
    for (const it of schedule) {
      const isDue =
        it.schedule_type === 'recurring' ? (it.recurrence_days ?? []).includes(dow) : it.scheduled_date === key;
      if (!isDue) continue;
      if (rand() < 0.07) continue; // 가끔 놓치는 날도 있어요
      const at = new Date(atKey(key, it.scheduled_time).getTime() + Math.floor(rand() * 20 - 5) * 60000);
      if (at.getTime() > now.getTime() - 30 * 60000) continue; // 아직 오지 않은 일정은 미완료
      const slot = resolveTimeSlot(at);
      // 엄마: 수유·낮잠·위생 / 아빠: 외출(등·하원)·야간 일부 — 현실적인 편차
      const dadProb: Record<Category, number> = { feeding: 0.4, nap: 0.45, medicine: 0.5, outing: 0.6, hygiene: 0.55, other: 0.5 };
      let p = dadProb[it.category];
      if (slot === 'night') p = 0.5;
      if (slot === 'weekend') p += 0.1;
      const actor = rand() < p ? DAD_ID : MOM_ID;
      const other = actor === DAD_ID ? MOM_ID : DAD_ID;
      let reaction: Reaction | null = null;
      if (other && rand() < 0.2) reaction = slot === 'night' ? 'night_hug' : reactionPool[Math.floor(rand() * 2)];
      logs.push({
        id: `log-${key}-${it.id}`, space_id: SPACE_ID, schedule_item_id: it.id, actor_user_id: actor, with_user_ids: [],
        category: it.category, time_slot: slot, checked_at: at.toISOString(),
        note: rand() < 0.08 ? t('seed.ateWell') : null, reaction,
        applied_weight: resolveWeight(weights, it.category, slot),
      });
    }
  }
  logs.sort((a, b) => a.checked_at.localeCompare(b.checked_at));
  return { space, members, weights, schedule, logs, currentUserId: MOM_ID };
}

function addIso(d: Date, days: number): string {
  return new Date(d.getTime() + days * 86400000).toISOString();
}
