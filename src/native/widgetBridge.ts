import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_GROUP } from '@/constants';
import { dateKey, timeLabel } from '@/domain/kst';
import { completionRate } from '@/domain/schedule';
import { participantsOf } from '@/domain/checkin';
import type { Snapshot } from '@/data/repository';
import { t } from '@/i18n';

/** 위젯이 읽을 App Group 공유 키. iOS 위젯 확장(com.yksoon.gatjidolbom.widget)은 이 키의 JSON 을 읽는다. */
export const WIDGET_STATE_KEY = `${APP_GROUP}.widget_state_v1`;

export interface WidgetState {
  version: 1;
  updatedAt: string;
  todayKey: string;
  todayDone: number;
  todayTotal: number;
  todayPercent: number;
  lastCheckin: { by: string; title: string | null; time: string } | null;
}

export function buildWidgetState(s: Snapshot, now: Date = new Date()): WidgetState {
  const key = dateKey(now);
  const rate = completionRate(s.schedule, s.logs, key);
  const last = [...s.logs].sort((a, b) => b.checked_at.localeCompare(a.checked_at))[0];
  const names = last
    ? participantsOf(last).map((id) => s.members.find((m) => m.user_id === id)?.display_name).filter((n): n is string => !!n)
    : [];
  const by = names.length > 1 ? `${names.join('·')}${t('common.togetherSuffix')}` : (names[0] ?? '');
  return {
    version: 1,
    updatedAt: now.toISOString(),
    todayKey: key,
    todayDone: rate.done,
    todayTotal: rate.total,
    todayPercent: rate.percent,
    lastCheckin: last
      ? {
          by,
          title: s.schedule.find((i) => i.id === last.schedule_item_id)?.title ?? null,
          time: timeLabel(new Date(last.checked_at)),
        }
      : null,
  };
}

export function serializeWidgetState(w: WidgetState): string {
  return JSON.stringify(w);
}

/**
 * 저장 지점. 현재는 AsyncStorage 폴백(웹 포함).
 * 네이티브 위젯 연동 시 이 함수에서 App Group UserDefaults(suite: APP_GROUP)에 같은 JSON 을 쓰도록 교체한다.
 */
export async function saveWidgetState(s: Snapshot, now: Date = new Date()): Promise<void> {
  try {
    await AsyncStorage.setItem(WIDGET_STATE_KEY, serializeWidgetState(buildWidgetState(s, now)));
  } catch {
    /* 위젯 상태 저장 실패는 앱 동작에 영향 없음 */
  }
}

/** 로그아웃·세션 정리 시 위젯에 남은 가족 정보를 지운다. */
export async function clearWidgetState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(WIDGET_STATE_KEY);
  } catch {
    /* 무시 */
  }
}
