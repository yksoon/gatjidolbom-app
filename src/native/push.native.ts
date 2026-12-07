import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import type { PushPermission } from '@/lib/pushPrefs';

export const pushSupported = true;
export const pushPlatform: 'ios' | 'android' | null = Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : null;

/** 앱이 켜져 있을 때도 알림을 보여 주고, Android 기본 채널을 만든다. 루트 레이아웃에서 한 번 호출. */
export function configureNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync('default', {
      name: '같이돌봄 알림',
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
