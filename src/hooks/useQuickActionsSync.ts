import { useEffect } from 'react';
import { AppState } from 'react-native';
import { QUICK_ACTIONS_INTERVAL_MS } from '@/domain/quickActions';
import { quickActionsSync, type QuickActionsInput } from '@/lib/quickActionsSync';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';

/**
 * 앱 아이콘 바로가기 동기화(앱 쪽). 로그인 + 공간 준비 + 오늘 기록 로드 후에만 동작한다(그 전에는 기존 항목을 건드리지 않는다).
 *  - 일정·기록·공간·구성원·언어가 바뀌면 500ms 디바운스, 60초마다, 앱이 active 가 될 때, inactive/background 로 갈 때는 즉시.
 *  - 내용이 같으면 생략(quickActionsSync 안). 앱이 꺼진 동안의 변경(배우자·위젯 완료)은 다음 실행까지 남을 수 있다.
 */
export function useQuickActionsSync(lang: string) {
  const status = useAuth((s) => s.status);
  const hasSpace = useAuth((s) => s.hasSpace);
  const userId = useAuth((s) => s.userId);
  const ready = useApp((s) => s.ready);
  const repoKind = useApp((s) => s.repoKind);
  const live = status === 'authed' && hasSpace === true && ready && repoKind === 'supabase' && !!userId;

  useEffect(() => {
    if (!live) return;
    const read = (): QuickActionsInput | null => {
      const s = useApp.getState();
      if (!s.ready || !s.space?.id || !userId) return null;
      return { schedule: s.schedule ?? [], logs: s.logs ?? [], spaceId: s.space.id, userId };
    };
    const save = () => { const i = read(); if (i) quickActionsSync.scheduleSave(i); };
    const now = () => { const i = read(); if (i) quickActionsSync.flush(i); };
    save();
    let prev = useApp.getState();
    const unsub = useApp.subscribe((s) => {
      if (s.schedule === prev.schedule && s.logs === prev.logs && s.space === prev.space && s.members === prev.members) { prev = s; return; }
      prev = s;
      save();
    });
    const interval = setInterval(save, QUICK_ACTIONS_INTERVAL_MS);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') save();
      else now(); // inactive · background
    });
    return () => {
      unsub();
      clearInterval(interval);
      sub.remove();
      quickActionsSync.cancelPending();
    };
  }, [live, lang, userId]);
}
