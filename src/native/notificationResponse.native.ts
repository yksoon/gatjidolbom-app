import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { getSupabase } from '@/lib/supabase';
import { feedbackText, handleResponse, type QuickDoneResult } from '@/lib/quickDone';
import { setAppBadge } from '@/native/badge';
import { useBadgePref } from '@/store/useBadgePref';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';
import { t } from '@/i18n';

async function onResult(r: QuickDoneResult): Promise<void> {
  if (r.status === 'ok') {
    try {
      const pref = useBadgePref.getState();
      if (!pref.hydrated) await pref.hydrate();
      if (!useBadgePref.getState().enabled) throw new Error('badge off');
      const n = await Notifications.getBadgeCountAsync();
      await setAppBadge(Math.max(0, n - 1));
    } catch {
      // 뱃지 실패 무시
    }
    const app = useApp.getState();
    if (app.ready) void app.resync();
  }
  try {
    await Notifications.scheduleNotificationAsync({ content: { title: t('common.appName'), body: feedbackText(r) }, trigger: null });
  } catch {
    // 피드백 실패 무시
  }
}

function onOpen(): void {
  if (useAuth.getState().status === 'authed') router.push('/(tabs)');
}

async function process(resp: Notifications.NotificationResponse | null): Promise<void> {
  if (!resp) return;
  await handleResponse(resp, { client: getSupabase(), onResult, onOpen });
}

// 모듈 최상위에서 1회 등록: 백그라운드 기동 시 화면 마운트 없이도 동작한다.
if (Platform.OS === 'ios' || Platform.OS === 'android') {
  Notifications.addNotificationResponseReceivedListener((resp) => void process(resp));
  void Notifications.getLastNotificationResponseAsync()
    .then(async (resp) => {
      await process(resp);
      if (resp) await Notifications.clearLastNotificationResponseAsync();
    })
    .catch(() => undefined);
}
