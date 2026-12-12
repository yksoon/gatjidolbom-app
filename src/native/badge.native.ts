import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { nextKstMidnight } from '@/domain/kst';

const RESET_ID = 'badge-reset-midnight';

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

/** 로그아웃 등: 권한과 무관하게 0 으로 지우고 자정 예약도 취소. */
export async function clearAppBadge(): Promise<void> {
  try {
    await Notifications.setBadgeCountAsync(0);
  } catch {
    // 무시
  }
  await cancelBadgeReset();
}
