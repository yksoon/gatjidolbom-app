import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';
import * as Application from 'expo-application';
import { dateKey } from '@/domain/kst';
import { APP_STORE_URL, dismissToday, loadNoticeState, shouldShowUpdateNotice } from '@/lib/updateNotice';

/** 1.0.x iOS 사용자에게 1.1.0 업데이트 안내 카드를 하루 한 번 보여 준다. */
export function useUpdateNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const state = await loadNoticeState();
      if (!alive || !state.ok) return;
      const show = shouldShowUpdateNotice({
        os: Platform.OS,
        appVersion: Application.nativeApplicationVersion,
        dismissedOn: state.dismissedOn,
        today: dateKey(new Date()),
      });
      if (show) setVisible(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const openStore = useCallback(() => {
    try {
      void Promise.resolve(Linking.openURL(APP_STORE_URL)).catch(() => undefined);
    } catch {
      // 열기 실패는 무시하고 카드를 유지한다.
    }
  }, []);

  const dismiss = useCallback(() => {
    setVisible(false);
    void dismissToday(dateKey(new Date()));
  }, []);

  return { visible, openStore, dismiss };
}
