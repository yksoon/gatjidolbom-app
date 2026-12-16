// 푸시 알림 설정 순수 로직 (UI·저장소 비의존). 서버 기본값(0007 notification_prefs)과 같게 유지한다.
import { t } from '@/i18n';
export type LeadMinutes = 0 | 10;

export interface NotificationPrefs {
  schedule_enabled: boolean;
  schedule_lead_minutes: LeadMinutes;
  checkin_enabled: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  schedule_enabled: true,
  schedule_lead_minutes: 0,
  checkin_enabled: true,
};

export const LEAD_OPTIONS: { value: LeadMinutes; label: string }[] = [
  { value: 0, get label() { return t('push.leadOnTime'); } },
  { value: 10, get label() { return t('push.lead10'); } },
];

export type PushPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

/** DB 행(또는 null) -> 앱 설정. 알 수 없는 값은 기본값으로 안전하게 되돌린다. */
export function normalizePrefs(row: Partial<Record<keyof NotificationPrefs, unknown>> | null | undefined): NotificationPrefs {
  const d = DEFAULT_NOTIFICATION_PREFS;
  return {
    schedule_enabled: typeof row?.schedule_enabled === 'boolean' ? row.schedule_enabled : d.schedule_enabled,
    schedule_lead_minutes: row?.schedule_lead_minutes === 10 ? 10 : 0,
    checkin_enabled: typeof row?.checkin_enabled === 'boolean' ? row.checkin_enabled : d.checkin_enabled,
  };
}

/** 이 기기에서 실제로 알림을 받을 수 있는 상태인가 (권한 허용 + 토큰 등록). */
export function canReceive(permission: PushPermission, hasToken: boolean): boolean {
  return permission === 'granted' && hasToken;
}

/** 권한 안내 문구: 거부된 경우 설정 탭에서 다시 켜는 방법을 알려 준다. */
export function permissionHint(permission: PushPermission): string | null {
  switch (permission) {
    case 'denied':
      return t('push.hintDenied');
    case 'undetermined':
      return t('push.hintUndetermined');
    case 'unsupported':
      return t('push.hintUnsupported');
    default:
      return null;
  }
}
