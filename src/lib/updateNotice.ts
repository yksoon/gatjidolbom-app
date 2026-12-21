import AsyncStorage from '@react-native-async-storage/async-storage';

export const APP_STORE_URL = 'https://apps.apple.com/app/id6843891942';
export const UPDATE_NOTICE_KEY = 'gatjidolbom.updateNotice.v1';

/** 1.0.x iOS 사용자에게만, 하루에 한 번(닫은 날 제외) 보여 준다. */
export function shouldShowUpdateNotice(input: { os: string; appVersion: string | null | undefined; dismissedOn: string | null; today: string }): boolean {
  if (input.os !== 'ios') return false;
  if (!input.appVersion || !input.appVersion.startsWith('1.0.')) return false;
  return input.dismissedOn !== input.today;
}

/** 닫은 날짜 읽기. 오류 시 null(호출부는 loadNoticeState로 오류를 구분해 '표시 안 함' 처리). */
export async function loadDismissedOn(): Promise<string | null> {
  return (await loadNoticeState()).dismissedOn;
}

/** ok=false(저장소 오류)면 카드를 보여 주지 않는다 = 비침습 우선. */
export async function loadNoticeState(): Promise<{ ok: boolean; dismissedOn: string | null }> {
  try {
    return { ok: true, dismissedOn: await AsyncStorage.getItem(UPDATE_NOTICE_KEY) };
  } catch {
    return { ok: false, dismissedOn: null };
  }
}

export async function dismissToday(today: string): Promise<void> {
  try {
    await AsyncStorage.setItem(UPDATE_NOTICE_KEY, today);
  } catch {
    // 저장 실패는 무시한다.
  }
}
