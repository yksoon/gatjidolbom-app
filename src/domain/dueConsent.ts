import { t } from '@/i18n';
import type { CareSpace } from './types';

/** 출산 예정일 동의 문구 버전(문구·방침이 바뀌면 올린다). 서버에 동의 기록과 함께 저장된다. */
export const DUE_CONSENT_VERSION = '2026-12-16';

/** 'YYYY-MM-DD' 날짜가 오늘(공간 시간대 기준 todayKey)보다 미래인가(출산 예정일). */
export function isFutureDate(birth: string | null | undefined, todayKey: string): boolean {
  return !!birth && /^\d{4}-\d{2}-\d{2}$/.test(birth) && birth > todayKey;
}

/** 미래 날짜(예정일)가 저장돼 있는데 명시적 동의가 없는가. */
export function needsDueConsent(space: Pick<CareSpace, 'baby_birth_date' | 'due_consent_at'> | null | undefined, todayKey: string): boolean {
  return !!space && isFutureDate(space.baby_birth_date, todayKey) && !space.due_consent_at;
}

/** 서버(RPC·트리거) 오류를 사용자 언어 메시지로 바꾼다. 서버 원문은 노출하지 않는다. */
export function mapDueConsentError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e ?? '');
  if (m.includes('due_date_consent_required')) return t('dueConsent.errors.required');
  if (m.includes('not_member')) return t('dueConsent.errors.notMember');
  return t('dueConsent.errors.generic');
}
