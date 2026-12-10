import * as ScreenOrientation from 'expo-screen-orientation';

let last: boolean | null = null;

/** 회전 허용이면 잠금 해제, 아니면 세로(PORTRAIT_UP) 잠금. 직전과 같으면 호출 생략, 실패는 로그만. */
export async function applyOrientation(allowRotate: boolean): Promise<void> {
  if (last === allowRotate) return;
  last = allowRotate;
  try {
    if (allowRotate) await ScreenOrientation.unlockAsync();
    else await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  } catch (e) {
    last = null;
    console.log('[diag] orientation', allowRotate ? 'unlock' : 'lock', 'failed', e instanceof Error ? e.message : String(e));
  }
}

export function resetOrientationPolicyForTest(): void {
  last = null;
}
