import { Platform, Share } from 'react-native';
import { POLICY_URLS } from '@/constants';
import { t } from '@/i18n';
import { copyText, type CopyResult } from '@/lib/clipboard';
import { formatInviteCode } from '@/lib/inviteCode';

export const INVITE_SHARE_URL = POLICY_URLS.home;

export type ShareResult = 'shared' | 'dismissed' | 'copied' | 'manual';

export interface ShareEnv {
  isWeb: boolean;
  nativeShare?: (msg: string) => Promise<{ action: string }>;
  webShare?: (data: { text: string }) => Promise<void>;
  copy: (text: string) => Promise<CopyResult>;
}

export function buildInviteShareMessage(rawCode: string, url: string = INVITE_SHARE_URL): string {
  if (!rawCode) return rawCode;
  return t('settings.shareMessage', { code: formatInviteCode(rawCode), url }).trim();
}

export function defaultShareEnv(): ShareEnv {
  const nav = (globalThis as { navigator?: Navigator }).navigator;
  return {
    isWeb: Platform.OS === 'web',
    nativeShare: (m) => Share.share({ message: m }),
    webShare: nav && typeof nav.share === 'function' ? (d) => nav.share(d) : undefined,
    copy: copyText,
  };
}

export async function shareInvite(rawCode: string, env: ShareEnv = defaultShareEnv()): Promise<ShareResult> {
  const msg = buildInviteShareMessage(rawCode);
  if (!env.isWeb) {
    try {
      if (!env.nativeShare) return await env.copy(msg);
      const r = await env.nativeShare(msg);
      return r.action === Share.dismissedAction ? 'dismissed' : 'shared';
    } catch {
      return env.copy(msg);
    }
  }
  if (!env.webShare) return env.copy(msg);
  try {
    await env.webShare({ text: msg });
    return 'shared';
  } catch (e) {
    if ((e as { name?: string } | null)?.name === 'AbortError') return 'dismissed';
    return env.copy(msg);
  }
}
