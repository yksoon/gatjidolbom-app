import type { Palette } from '@/theme';

/** 전체 members 순서 기준 index. 없으면 -1 */
export const memberIndex = (members: { user_id: string }[], userId: string) => members.findIndex((m) => m.user_id === userId);

/** 구성원 index별 색 세트(구성원 고정 순서, 승패 뉘앙스 없는 중립 파스텔). idx<0(탈퇴·미확인)은 중립 세이지. */
export const memberTone = (c: Palette, idx: number) => {
  if (idx < 0) return { solid: c.warmGray, soft: c.sageSoft, line: c.sageLine };
  const i = idx % 4;
  return {
    solid: [c.pastelA, c.pastelB, c.pastelC, c.pastelD][i],
    soft: [c.memberSoftA, c.memberSoftB, c.memberSoftC, c.memberSoftD][i],
    line: [c.memberLineA, c.memberLineB, c.memberLineC, c.memberLineD][i],
  };
};
