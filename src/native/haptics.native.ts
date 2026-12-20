import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** 사용자가 직접 당겨서 새로고침을 시작할 때 iOS Light 햅틱 1회. 실패는 조용히 무시. */
export function refreshHaptic(): void {
  if (Platform.OS !== 'ios') return;
  try {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  } catch {
    // 햅틱 실패는 새로고침 흐름에 영향 없음
  }
}

/** 체크인 저장 성공 시 성공 햅틱 1회. iOS Success / Android Confirm(API 30+, 미만은 Virtual_Key). 실패는 조용히 무시. */
export function completeHaptic(): void {
  try {
    if (Platform.OS === 'ios') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } else if (Platform.OS === 'android') {
      const type = Number(Platform.Version) >= 30 ? Haptics.AndroidHaptics.Confirm : Haptics.AndroidHaptics.Virtual_Key;
      void Haptics.performAndroidHapticsAsync(type).catch(() => undefined);
    }
  } catch {
    // 햅틱 실패는 체크인 흐름에 영향 없음
  }
}
