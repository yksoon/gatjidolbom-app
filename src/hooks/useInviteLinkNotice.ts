import { useEffect } from 'react';
import { normalizeInviteCode } from '@/lib/inviteCode';
import { usePendingInvite } from '@/lib/pendingInvite';

/** 이미 공간에 속한 사용자가 초대 링크를 받았을 때: 같은 공간이면 조용히 버리고, 다르면 안내 후 버린다. */
export function useInviteLinkNotice(myInviteCode: string | null | undefined, notify: (msg: string) => void, message: string) {
  const pending = usePendingInvite((s) => s.code);
  useEffect(() => {
    if (!pending) return;
    const same = !!myInviteCode && normalizeInviteCode(myInviteCode) === pending;
    usePendingInvite.getState().clear();
    if (!same) notify(message);
  }, [pending, myInviteCode, notify, message]);
}
