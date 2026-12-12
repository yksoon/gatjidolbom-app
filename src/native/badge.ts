// 웹/미지원 환경용 스텁. 네이티브 구현은 badge.native.ts (expo-notifications).
export async function setAppBadge(_n: number): Promise<void> {}
export async function clearAppBadge(): Promise<void> {}
export async function scheduleBadgeReset(_n: number): Promise<void> {}
export async function cancelBadgeReset(): Promise<void> {}
