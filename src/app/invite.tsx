import { useEffect } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { usePendingInvite } from '@/lib/pendingInvite';

/** 웹/폴백용 초대 링크 라우트(/invite?code=…). 코드를 보관하고 홈으로 보내면 가드가 상태별로 분기한다. UI 없음. */
export default function InviteRoute() {
  const { code } = useLocalSearchParams<{ code?: string | string[] }>();
  useEffect(() => {
    const c = Array.isArray(code) ? code[0] : code;
    usePendingInvite.getState().capture(c);
    router.replace('/');
  }, [code]);
  return null;
}
