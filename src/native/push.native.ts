import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { QUICK_DONE_OPENS_APP } from '@/config/features';
import type { PushPermission } from '@/lib/pushPrefs';
import { t } from '@/i18n';

export const pushSupported = true;
export const pushPlatform: 'ios' | 'android' | null = Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : null;

/** 앱이 켜져 있을 때도 알림을 보여 주고, Android 기본 채널을 만든다. 루트 레이아웃에서 한 번 호출. */
export async function handleNotification(n: Notifications.Notification) {
  const data = n?.request?.content?.data as { type?: string } | undefined;
  // 자정 뱃지 초기화용 무음 알림은 포그라운드에서 아무것도 하지 않는다(앱이 계산한 값 우선)
  if ((data?.type === 'badge_reset' || data?.type === 'badge_step')) return { shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
  return { shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false };
}

/** 일정 알림 버튼 등록(식별자에 ':'·'-' 금지). '함께 완료'는 본인 외 구성원이 정확히 1명일 때만 붙인다. Android 는 등록하지 않아 버튼이 없다. */
export function registerScheduleActions(together: boolean): void {
  if (Platform.OS !== 'ios') return;
  const options = { opensAppToForeground: QUICK_DONE_OPENS_APP, isAuthenticationRequired: true };
  void Notifications.setNotificationCategoryAsync('schedule_done', [
    { identifier: 'done', buttonTitle: t('push.doneAction'), options },
    ...(together ? [{ identifier: 'done_together', buttonTitle: t('push.doneTogetherAction'), options }] : []),
  ]).catch(() => undefined);
}

export function configureNotifications(): void {
  Notifications.setNotificationHandler({ handleNotification });
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync('default', {
      name: t('push.channelName'),
      importance: AndroidImportance.DEFAULT,
    }).catch(() => undefined);
  }
}

const toPermission = (s: Notifications.NotificationPermissionsStatus): PushPermission =>
  s.granted ? 'granted' : s.status === 'undetermined' || (s.canAskAgain && s.status !== 'denied') ? 'undetermined' : 'denied';

export async function getPermission(): Promise<PushPermission> {
  try { return toPermission(await Notifications.getPermissionsAsync()); } catch { return 'unsupported'; }
}

/** 시스템 권한 팝업. 설명 카드에서 사용자가 '알림 켜기'를 눌렀을 때만 호출한다. */
export async function requestPermission(): Promise<PushPermission> {
  try { return toPermission(await Notifications.requestPermissionsAsync()); } catch { return 'unsupported'; }
}

/** Expo push token. projectId 는 app.json extra.eas.projectId (EAS). 실패하면 null (예: Android FCM 미설정). */
export async function getPushToken(): Promise<string | null> {
  try {
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
    const r = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    return r.data || null;
  } catch {
    return null;
  }
}

export async function openSystemSettings(): Promise<void> {
  await Linking.openSettings().catch(() => undefined);
}
