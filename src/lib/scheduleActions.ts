// 일정 알림 버튼 구성 판단(순수). 반환: true=함께 완료 포함, false=완료만, null=다시 등록하지 않음(iOS 에 남은 등록 유지).
import type { SpaceMember } from '@/domain/types';

export function scheduleActionsTogether(i: {
  status: 'loading' | 'authed' | 'anon' | string;
  hasSpace?: boolean | null;
  ready: boolean;
  userId?: string | null;
  members?: SpaceMember[];
}): boolean | null {
  if (i.status === 'loading') return null;
  if (i.status !== 'authed') return false;
  if (i.hasSpace === false) return false;
  if (!i.ready || !i.userId || !i.members) return null;
  const others = new Set(i.members.map((m) => m.user_id).filter((id) => id !== i.userId));
  return others.size === 1;
}
