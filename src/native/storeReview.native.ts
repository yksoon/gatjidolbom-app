import { requireOptionalNativeModule } from 'expo';

type StoreReviewModule = typeof import('expo-store-review');

/** 모듈이 없는 환경(구 바이너리 등)에서도 크래시하지 않도록 존재를 먼저 확인한 뒤 지연 require 한다. */
function loadModule(): StoreReviewModule | null {
  try {
    if (!requireOptionalNativeModule('ExpoStoreReview')) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-store-review') as StoreReviewModule;
  } catch {
    return null;
  }
}

/** OS 공식 별점 팝업을 쓸 수 있는가. 없음·예외는 false. */
export async function isStoreReviewAvailable(): Promise<boolean> {
  try {
    const m = loadModule();
    return m ? await m.isAvailableAsync() : false;
  } catch {
    return false;
  }
}

/** OS 공식 별점 팝업 요청. 모듈 없음·미지원·예외는 false(스토어 URL 대체 이동 없음). */
export async function requestStoreReview(): Promise<boolean> {
  try {
    const m = loadModule();
    if (!m || !(await m.isAvailableAsync())) return false;
    await m.requestReview();
    return true;
  } catch {
    return false;
  }
}
