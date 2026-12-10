import Constants from 'expo-constants';
import * as Application from 'expo-application';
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
  if (!version) return '같이돌봄';
  const build = clean(nativeBuild);
  return build ? `같이돌봄 v${version} (빌드 ${build})` : `같이돌봄 v${version}`;
}

export function getAppVersionLabel(): string {
  try {
    const native = Platform.OS !== 'web';
    return formatAppVersion({
      platform: Platform.OS,
      nativeVersion: native ? Application.nativeApplicationVersion : null,
      nativeBuild: native ? Application.nativeBuildVersion : null,
      configVersion: Constants.expoConfig?.version ?? null,
    });
  } catch {
    return '같이돌봄';
  }
}
