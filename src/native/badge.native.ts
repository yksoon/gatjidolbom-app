import * as Notifications from 'expo-notifications';

let last: number | null = null;

/** 앱 아이콘 뱃지 설정. 권한이 없으면 조용히 건너뛴다(권한 팝업은 절대 띄우지 않음). */
export async function setAppBadge(n: number): Promise<void> {
  try {
    if (last === n) return;
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted || p.ios?.allowsBadge === false) return;
    await Notifications.setBadgeCountAsync(n);
    last = n;
  } catch {
    // 뱃지 실패는 무시
  }
}

/** 로그아웃 등: 권한과 무관하게 0 으로 지우고 캐시 초기화. */
export async function clearAppBadge(): Promise<void> {
  last = null;
  try {
    await Notifications.setBadgeCountAsync(0);
  } catch {
    // 무시
  }
}
