import { kstParts } from './kst';
import type { TimeSlot } from './types';

/**
 * Asia/Seoul 로컬 시각 기준 시간대 분류. 경계는 [시작, 끝) 반열림 구간.
 *  - 23:00 <= t < 익일 07:00           -> night (요일 무관)
 *  - 07:00 <= t < 18:00, 평일(월~금)   -> weekday_day
 *  - 18:00 <= t < 23:00, 평일          -> weekday_evening
 *  - 07:00 <= t < 23:00, 주말(토·일)   -> weekend
 * 요일은 해당 시각이 속한 달력일 기준이다 (토요일 02:00 은 night).
 */
export function resolveTimeSlot(date: Date): TimeSlot {
  const { hour, dow } = kstParts(date);
  if (hour >= 23 || hour < 7) return 'night';
  if (dow === 0 || dow === 6) return 'weekend';
  return hour < 18 ? 'weekday_day' : 'weekday_evening';
}
