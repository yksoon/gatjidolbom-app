import { Platform } from 'react-native';
import * as ExpoClipboard from 'expo-clipboard';

export type CopyResult = 'copied' | 'manual';

export interface ClipboardEnv {
  isWeb: boolean;
  nativeSet: (text: string) => Promise<unknown>;
  navigatorWrite?: (text: string) => Promise<void>;
  /** 숨김 textarea + execCommand('copy') 폴백. 성공 여부 반환 */
  execCopy?: (text: string) => boolean;
}

export function execCommandCopy(text: string, doc: Document | undefined = (globalThis as { document?: Document }).document): boolean {
  if (!doc?.body) return false;
  const ta = doc.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.top = '0';
  ta.style.left = '-9999px';
  ta.style.opacity = '0';
  doc.body.appendChild(ta);
  try {
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    return !!doc.execCommand?.('copy');
  } catch {
    return false;
  } finally {
    doc.body.removeChild(ta);
  }
}

function defaultEnv(): ClipboardEnv {
  const nav = (globalThis as { navigator?: Navigator }).navigator;
  return {
    isWeb: Platform.OS === 'web',
    nativeSet: (t) => ExpoClipboard.setStringAsync(t),
    navigatorWrite: nav?.clipboard?.writeText ? (t) => nav.clipboard.writeText(t) : undefined,
    execCopy: (t) => execCommandCopy(t),
  };
}

/**
 * 복사 시도. 'copied' = 클립보드에 들어감, 'manual' = 모두 실패 -> 호출 측이 선택 가능한 텍스트 모달을 보여 준다.
 * 웹(HTTP 사설 IP 등 비보안 컨텍스트)에서는 navigator.clipboard 가 없을 수 있다.
 */
export async function copyText(text: string, env: ClipboardEnv = defaultEnv()): Promise<CopyResult> {
  if (!env.isWeb) {
    try {
      await env.nativeSet(text);
      return 'copied';
    } catch {
      return 'manual';
    }
  }
  if (env.navigatorWrite) {
    try {
      await env.navigatorWrite(text);
      return 'copied';
    } catch {
      /* execCommand 로 폴백 */
    }
  }
  try {
    if (env.execCopy?.(text)) return 'copied';
  } catch {
    /* manual */
  }
  return 'manual';
}
