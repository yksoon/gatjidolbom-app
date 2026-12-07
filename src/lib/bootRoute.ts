export interface BootInput {
  /** 서버 검증을 통과했거나 오프라인이라 유지된 세션이 있는가 */
  hasSession: boolean;
  /** 세션이 있을 때 소속 공간 유무 */
  hasSpace: boolean | null;
  /** 웰컴(첫 소개)을 이미 봤는가 */
  welcomeSeen: boolean;
}

/** 부팅 직후 보내야 할 첫 화면. */
export function resolveBootRoute({ hasSession, hasSpace, welcomeSeen }: BootInput): '/' | '/onboarding' | '/welcome' | '/login' {
  if (hasSession) return hasSpace ? '/' : '/onboarding';
  return welcomeSeen ? '/login' : '/welcome';
}

export interface SplashPlan {
  /** 스플래시를 최소 이만큼(ms) 보여 준다 */
  minMs: number;
  /** true: 머리-팔-아이 순차 애니메이션, false: 완성된 로고를 짧게 */
  sequence: boolean;
}

/** 재방문(로컬 세션 있음)·웹·동작 줄이기에 따라 스플래시 길이를 정한다. */
export function planSplash({ returning, web, reduceMotion }: { returning: boolean; web: boolean; reduceMotion: boolean }): SplashPlan {
  if (reduceMotion) return { minMs: returning ? 500 : 900, sequence: false };
  if (returning || web) return { minMs: 600, sequence: false };
  return { minMs: 1500, sequence: true };
}
