import { Platform } from 'react-native';
import * as Updates from 'expo-updates';

/** OTA 업데이트는 네이티브 릴리스 빌드에서만 동작한다. 웹·개발 빌드에서는 호출하지 않는다. */
export function isOtaAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  try {
    return !__DEV__ && Updates.isEnabled === true;
  } catch {
    return false;
  }
}

const short = (v?: string | null) => (v ? v.slice(0, 8) : '-');

export function otaInfo() {
  if (!isOtaAvailable()) return null;
  return {
    channel: Updates.channel ?? '-',
    runtime: short(Updates.runtimeVersion),
    updateId: Updates.isEmbeddedLaunch ? '기본 번들' : short(Updates.updateId),
  };
}

export type OtaResult = 'unavailable' | 'latest' | 'reloading' | 'error';

/** 확인 → 내려받기 → 재시작. 새 업데이트가 없으면 'latest'. */
export async function checkAndApplyUpdate(): Promise<OtaResult> {
  if (!isOtaAvailable()) return 'unavailable';
  try {
    const r = await Updates.checkForUpdateAsync();
    if (!r.isAvailable) return 'latest';
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
    return 'reloading';
  } catch {
    return 'error';
  }
}
