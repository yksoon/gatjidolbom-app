import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { Platform } from 'react-native';
import { t } from '@/i18n';

type Input = {
  platform: string;
  nativeVersion?: string | null;
  nativeBuild?: string | null;
  configVersion?: string | null;
};

const clean = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

export function formatAppVersion({ platform, nativeVersion, nativeBuild, configVersion }: Input): string {
  const version = clean(nativeVersion) ?? clean(configVersion);
  if (platform === 'web') return version ? t('common.webPreviewVersion', { name: t('common.appName'), version }) : t('common.webPreview', { name: t('common.appName') });
  if (!version) return t('common.appName');
  const build = clean(nativeBuild);
  return build ? t('common.versionBuild', { name: t('common.appName'), version, build }) : t('common.version', { name: t('common.appName'), version });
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
    return t('common.appName');
  }
}
