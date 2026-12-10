import { AppState } from 'react-native';

interface Deps {
  getCount: () => number;
  apply: (n: number) => void | Promise<void>;
}

export interface AppBadge {
  /** 값이 바뀐 경우에만 apply (force 면 항상) */
  update(force?: boolean): void;
  dispose(): void;
}

export function createAppBadge({ getCount, apply }: Deps): AppBadge {
  let last: number | null = null;
  let disposed = false;
  const update = (force = false) => {
    if (disposed) return;
    const n = getCount();
    if (!force && n === last) return;
    last = n;
    void Promise.resolve(apply(n)).catch(() => undefined);
  };
  return {
    update,
    dispose: () => {
      disposed = true;
    },
  };
}

/** 최초 1회 적용 + AppState 변화(background/inactive/active 시 강제) 구독. 반환값은 해제 함수. 상태 변경 구독은 호출 측에서 badge.update() 로 연결. */
export function attachAppBadge(deps: Deps): { update: () => void; detach: () => void } {
  const badge = createAppBadge(deps);
  badge.update(true);
  const sub = AppState.addEventListener('change', (st) => {
    if (st === 'background' || st === 'inactive' || st === 'active') badge.update(true);
  });
  return {
    update: () => badge.update(),
    detach: () => {
      sub.remove();
      badge.dispose();
    },
  };
}
