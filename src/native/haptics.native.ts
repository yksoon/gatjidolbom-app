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
