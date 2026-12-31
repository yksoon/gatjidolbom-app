// 웹/미지원 환경용 스텁. 네이티브 구현은 push.native.ts (expo-notifications). 웹 번들에는 네이티브 모듈이 들어가지 않는다.
import type { PushPermission } from '@/lib/pushPrefs';

export const pushSupported = false;
export const pushPlatform: 'ios' | 'android' | null = null;
export function configureNotifications(): void {}
export function registerScheduleActions(_together: boolean): void {}
export async function getPermission(): Promise<PushPermission> { return 'unsupported'; }
export async function requestPermission(): Promise<PushPermission> { return 'unsupported'; }
export async function getPushToken(): Promise<string | null> { return null; }
export async function openSystemSettings(): Promise<void> {}
