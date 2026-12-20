import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { atKey, dateKey, nextKstMidnight } from '@/domain/kst';
import { BADGE_STEPS_MAX, type BadgeStep } from '@/domain/badge';

const RESET_ID = 'badge-reset-midnight';
export const stepId = (i: number) => `badge-step-${i}`;

/** 앱 아이콘 뱃지 설정. 권한이 없으면 조용히 건너뛴다(권한 팝업은 절대 띄우지 않음). 중복 방지는 호출 측(createAppBadge)이 한다. */
export async function setAppBadge(n: number): Promise<void> {
  try {
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted || p.ios?.allowsBadge === false) return;
    await Notifications.setBadgeCountAsync(n);
  } catch {
    // 뱃지 실패는 무시
  }
}

/** 자정 예약 취소. 실패는 무시. */
export async function cancelBadgeReset(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(RESET_ID);
  } catch {
    // 무시
  }
}

/** iOS: 다음 KST 자정에 뱃지를 0으로 만드는 무음 예약 알림(고정 id 1개). n<=0 이면 취소만. */
export async function scheduleBadgeReset(n: number): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted || p.ios?.allowsBadge === false) return;
    await cancelBadgeReset();
    if (n <= 0) return;
    await Notifications.scheduleNotificationAsync({
      identifier: RESET_ID,
      content: { badge: 0, sound: false, data: { type: 'badge_reset' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: nextKstMidnight(new Date()) },
    });
  } catch {
    // 무시
  }
}

/** 단계 예약 전부 취소(고정 id badge-step-0..19). 실패는 무시. */
export async function cancelBadgeSteps(): Promise<void> {
  for (let i = 0; i < BADGE_STEPS_MAX; i++) {
    try {
      await Notifications.cancelScheduledNotificationAsync(stepId(i));
    } catch {
      // 무시
    }
  }
}

/** iOS: 아직 시작 전인 일정의 시작 시각마다 뱃지를 올리는 무음 예약(본문 없음). 기존 단계는 먼저 전부 취소. Android 는 빈 알림이 노출되므로 예약하지 않는다. */
export async function scheduleBadgeSteps(steps: BadgeStep[]): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted || p.ios?.allowsBadge === false) return;
    await cancelBadgeSteps();
    const now = Date.now();
    const key = dateKey(new Date());
    for (let i = 0; i < Math.min(steps.length, BADGE_STEPS_MAX); i++) {
      const date = atKey(key, steps[i].at);
      if (date.getTime() <= now) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: stepId(i),
        content: { badge: steps[i].count, sound: false, data: { type: 'badge_step' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    }
  } catch {
    // 무시
  }
}

/** 완료된 일정·지난 날짜 일정·체크인 알림을 알림센터/트레이에서 치운다(Android 런처 숫자도 같이 맞춰진다). 실패는 무시. */
export async function dismissStaleNotifications(doneIds: Iterable<string>, todayKey: string): Promise<void> {
  try {
    const done = new Set(doneIds);
    const list = await Notifications.getPresentedNotificationsAsync();
    for (const n of list ?? []) {
      const d = n?.request?.content?.data as { type?: string; itemId?: string; occurrenceDate?: string } | undefined;
      const stale =
        d?.type === 'checkin' ||
        (d?.type === 'schedule' && ((typeof d.itemId === 'string' && done.has(d.itemId)) || (typeof d.occurrenceDate === 'string' && d.occurrenceDate !== todayKey)));
      if (stale) await Notifications.dismissNotificationAsync(n.request.identifier);
    }
  } catch {
    // 무시
  }
}

/** 로그아웃 등: 권한과 무관하게 0 으로 지우고 자정 예약도 취소. */
export async function clearAppBadge(): Promise<void> {
  try {
    await Notifications.setBadgeCountAsync(0);
  } catch {
    // 무시
  }
  await cancelBadgeReset();
  await cancelBadgeSteps();
}
