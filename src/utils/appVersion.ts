import Constants from 'expo-constants';
import { Platform } from 'react-native';

type Input = {
  platform: string;
  nativeVersion?: string | null;
  nativeBuild?: string | null;
  configVersion?: string | null;
};

const clean = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

export function formatAppVersion({ platform, nativeVersion, nativeBuild, configVersion }: Input): string {
  const version = clean(nativeVersion) ?? clean(configVersion);
  if (platform === 'web') return version ? `웹 미리보기 · 같이돌봄 v${version}` : '웹 미리보기 · 같이돌봄';
  if (!version) return '앱 · 같이돌봄';
  const build = clean(nativeBuild);
  return build ? `앱 · 같이돌봄 v${version} (${build})` : `앱 · 같이돌봄 v${version}`;
}

export function getAppVersionLabel(): string {
  try {
    // expo-constants 타입에 nativeAppVersion/nativeBuildVersion 없음 -> 네이티브 값은 null, expoConfig.version으로 대체
    return formatAppVersion({
      platform: Platform.OS,
      nativeVersion: null,
      nativeBuild: null,
      configVersion: Constants.expoConfig?.version ?? null,
    });
  } catch {
    return '앱 · 같이돌봄';
  }
}
