import { addDaysKey } from '@/domain/kst';
import type { CareSpace } from '@/domain/types';

export const FREE_HISTORY_DAYS = 30;
export const PAID_RETENTION_DAYS = 3650;

export interface PlanInfo {
  tier: 'free' | 'paid';
  /** 광고 배너 노출 여부 */
  showAds: boolean;
  /** 30일 이전 아카이브·리포트 사용 가능 여부 */
  archiveEnabled: boolean;
  /** 조회 가능 일수 (free=30) */
  historyDays: number;
}

/** 플랜 판정은 앱 전체에서 이 함수 한 곳에서만 한다. */
export function getPlan(space: CareSpace | null | undefined, now: Date = new Date()): PlanInfo {
  const expired =
    !!space?.subscription_expires_at && new Date(space.subscription_expires_at).getTime() < now.getTime();
  const paid = !!space && space.plan_tier === 'paid' && !expired;
  return {
    tier: paid ? 'paid' : 'free',
    showAds: !(paid || (!!space && space.ads_removed && !expired)),
    archiveEnabled: paid,
    historyDays: paid ? Math.max(space?.archive_retention_days ?? PAID_RETENTION_DAYS, FREE_HISTORY_DAYS) : FREE_HISTORY_DAYS,
  };
}

/** 조회 가능한 가장 이른 날짜(오늘 포함 historyDays 일). 무료 = 오늘 포함 30일. */
export function historyStartKey(plan: PlanInfo, todayKey: string): string {
  return addDaysKey(todayKey, -(plan.historyDays - 1));
}

/** 돌봄 기록에서 이 날짜를 볼 수 있는가: 오늘 이전이면서 플랜 시작일 이후. 미래 날짜·시작일 이전은 불가. */
export function canViewDay(plan: PlanInfo, key: string, todayKey: string): boolean {
  return key <= todayKey && key >= historyStartKey(plan, todayKey);
}
