import type { CareSpace, CheckinLog } from '@/domain/types';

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

export function planCutoff(plan: PlanInfo, now: Date = new Date()): Date {
  return new Date(now.getTime() - plan.historyDays * 24 * 60 * 60 * 1000);
}

export function visibleLogs(logs: CheckinLog[], plan: PlanInfo, now: Date = new Date()): CheckinLog[] {
  const cutoff = planCutoff(plan, now).getTime();
  return logs.filter((l) => new Date(l.checked_at).getTime() >= cutoff);
}

/** 30일 이전 기록 (paid 아카이브 대상) */
export function archivedLogs(logs: CheckinLog[], now: Date = new Date()): CheckinLog[] {
  const cutoff = now.getTime() - FREE_HISTORY_DAYS * 24 * 60 * 60 * 1000;
  return logs.filter((l) => new Date(l.checked_at).getTime() < cutoff);
}
