// 웹/미지원 환경용 스텁. 네이티브 구현은 storeReview.native.ts (expo-store-review).
export async function isStoreReviewAvailable(): Promise<boolean> {
  return false;
}
export async function requestStoreReview(): Promise<boolean> {
  return false;
}
