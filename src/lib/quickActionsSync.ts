// 바로가기 동기화 컨트롤러: 500ms 디바운스 저장(내용이 같으면 생략)·삭제(세대 번호로 늦은 저장이 되살리지 못하게 막음).
// 순수 로직 + 주입 가능한 의존성이라 Jest 에서 네이티브 없이 검증한다.
import { QUICK_ACTIONS_DEBOUNCE_MS, buildShortcutItems, pickQuickActions, shortcutItemsKey, type ShortcutLabels } from '@/domain/quickActions';
import type { CheckinLog, ScheduleItem } from '@/domain/types';
import type { QuickActionsBridge } from '@/native/quickActions';
import { quickActionsBridge } from '@/native/quickActions';
import { t } from '@/i18n';

export interface QuickActionsInput {
  schedule: ScheduleItem[];
  logs: CheckinLog[];
  spaceId: string;
  userId: string;
}

export interface QuickActionsSyncDeps {
  bridge: QuickActionsBridge;
  now: () => Date;
  labels: () => ShortcutLabels;
}

export function createQuickActionsSync(deps: QuickActionsSyncDeps) {
  let generation = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastKey = '';

  const cancelPending = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  async function apply(input: QuickActionsInput, gen: number): Promise<void> {
    const picks = pickQuickActions(input.schedule, input.logs, deps.now());
    const items = buildShortcutItems(picks, { spaceId: input.spaceId, userId: input.userId }, deps.labels());
    const key = shortcutItemsKey(items);
    if (key === lastKey) return;
    lastKey = key;
    await deps.bridge.setItems(items);
    // 저장 중에 로그아웃·삭제가 일어났다면 방금 올린 항목을 되살리지 않는다.
    if (gen !== generation) { lastKey = ''; await deps.bridge.clear(); }
  }

  /** 500ms 디바운스로 갱신(이전 예약은 취소). */
  function scheduleSave(input: QuickActionsInput) {
    if (!deps.bridge.available) return;
    cancelPending();
    const gen = generation;
    timer = setTimeout(() => {
      timer = null;
      if (gen !== generation) return;
      void apply(input, gen);
    }, QUICK_ACTIONS_DEBOUNCE_MS);
  }

  /** 디바운스 없이 즉시(앱이 inactive/background 로 갈 때). */
  function flush(input: QuickActionsInput) {
    if (!deps.bridge.available) return;
    cancelPending();
    void apply(input, generation);
  }

  /** 로그아웃·세션 정리·탈퇴·공간 없음 확정: 예약 취소 → 바로가기·대기 액션 삭제. */
  async function teardown(): Promise<void> {
    generation += 1;
    cancelPending();
    lastKey = '';
    if (!deps.bridge.available) return;
    await deps.bridge.clear();
  }

  return { scheduleSave, flush, teardown, cancelPending, generation: () => generation };
}

export const quickActionsSync = createQuickActionsSync({
  bridge: quickActionsBridge,
  now: () => new Date(),
  labels: () => ({
    title: (title) => t('quickActions.title', { title }),
    subtitle: (time) => t('quickActions.subtitle', { time }),
  }),
});
