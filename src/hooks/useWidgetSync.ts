import { useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { APP_GROUP } from '@/constants';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';
import { widgetSync } from '@/lib/widgetSync';

/**
 * 위젯 동기화(앱 쪽). 로그인 + 공간 준비 후에만 동작한다.
 *  - 스토어의 일정·기록·공간·구성원 또는 언어가 바뀌면 500ms 디바운스로 스냅샷 저장(내용이 같으면 생략). refresh()·Realtime 도 같은 스토어 변경이라 포함된다.
 *  - 토큰 발급·등록(7일마다 재등록), 앱 복귀 때 위젯 완료가 더 최신이면 resync 1회.
 */
export function useWidgetSync(lang: string) {
  const status = useAuth((s) => s.status);
  const hasSpace = useAuth((s) => s.hasSpace);
  const ready = useApp((s) => s.ready);
  const repoKind = useApp((s) => s.repoKind);
  useEffect(() => {
    // v1 위젯 상태 키(예전 AsyncStorage 폴백)는 더 쓰지 않는다.
    void AsyncStorage.removeItem(`${APP_GROUP}.widget_state_v1`).catch(() => undefined);
  }, []);
  const live = status === 'authed' && hasSpace === true && ready && repoKind === 'supabase';

  useEffect(() => {
    if (!live) return;
    let loadedAt = new Date();
    let prev = useApp.getState();
    const save = () => {
      const s = useApp.getState();
      const me = s.members?.find((m) => m.user_id === s.currentUserId)?.display_name ?? '';
      widgetSync.scheduleSave({ schedule: s.schedule ?? [], logs: s.logs ?? [], meName: me, lang }, loadedAt);
    };
    save();
    void widgetSync.ensureToken();
    const unsub = useApp.subscribe((s) => {
      if (s.schedule === prev.schedule && s.logs === prev.logs && s.space === prev.space && s.members === prev.members) { prev = s; return; }
      prev = s;
      loadedAt = new Date();
      save();
    });
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      void widgetSync.ensureToken();
      void widgetSync.widgetCompletedAfter(loadedAt.getTime()).then((newer) => { if (newer) void useApp.getState().resync(); });
    });
    return () => {
      unsub();
      sub.remove();
      widgetSync.cancelPending();
    };
  }, [live, lang]);
}
