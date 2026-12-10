/** 콘텐츠 최대 폭(pt). 접는 폰 내부 화면(약 669pt) 등 넓은 화면에서 카드가 과하게 늘어나지 않게 한다. */
export const CONTENT_MAX_WIDTH = 640;

/** 분할(2열) 레이아웃 최소 창 폭(pt). 폭이 이 이상이고 가로(w > h)일 때만 분할한다. */
export const SPLIT_MIN_WIDTH = 900;
/** 짧은 변이 이 값 이상일 때만 회전을 허용한다(펼친 Duo 내부·폴더블·태블릿). 일반 폰은 세로 잠금. */
export const ROTATE_MIN_SHORT_SIDE = 600;
/** 분할 시 전체 콘텐츠 최대 폭. */
export const SPLIT_MAX_WIDTH = 1200;
/** 분할 두 열 사이 간격. 1:1 분할이라 펼친 Duo의 힌지(정중앙)가 이 거터에 떨어진다. */
export const SPLIT_GAP = 24;

export interface LayoutMode { split: boolean; allowRotate: boolean }

/** 창 크기만으로 판정한다(방향값 사용 금지). */
export function layoutModeFor(w: number, h: number): LayoutMode {
  return { split: w >= SPLIT_MIN_WIDTH && w > h, allowRotate: Math.min(w, h) >= ROTATE_MIN_SHORT_SIDE };
}
