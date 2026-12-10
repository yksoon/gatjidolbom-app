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

/** 화면 비율(긴 변/짧은 변)이 이 값 미만이면 회전을 허용한다(Duo 외부 1.46·내부 1.42). 길쭉한 폰(≥1.6)은 세로 잠금. */
export const ASPECT_LOCK_MIN = 1.6;
/** 오른쪽 inset 이 이 값 이상이면 상태 열(레일) 후보. */
export const RAIL_MIN_INSET = 24;
/** 분할·레일 모드에서 둥근 모서리를 피하는 상단·좌측 최소 여백(pt). */
export const CORNER_PAD = 24;
/** 레일 탭 위쪽 예약 높이(상태 열 높이 추정, pt). */
export const RAIL_TOP_RESERVE = 120;
/** 좁은 창에서 아래 정렬할 때 최소 아래 여백(Duo 외부 오른쪽 아래 모서리 곡선, pt). */
export const RAIL_BOTTOM_MIN = 56;
/** 레일 탭 최소 폭(pt). */
export const RAIL_MIN_WIDTH = 64;

export interface LayoutMode { split: boolean; allowRotate: boolean }
export interface RailInsets { top: number; right: number; bottom: number; left: number }

/** 창 크기만으로 판정한다(방향값 사용 금지). */
export function layoutModeFor(w: number, h: number): LayoutMode {
  const short = Math.min(w, h);
  const long = Math.max(w, h);
  const allowRotate = short >= ROTATE_MIN_SHORT_SIDE || (short > 0 && long / short < ASPECT_LOCK_MIN);
  return { split: w >= SPLIT_MIN_WIDTH && w > h, allowRotate };
}

/** 오른쪽 세로 상태 열(Duo 등) 감지: insets 기준(방향값·기기명 금지). Android 는 제외. */
export function railModeFor(insets: RailInsets, platform: string): boolean {
  return (platform === 'ios' || platform === 'web')
    && insets.right >= RAIL_MIN_INSET
    && insets.right > insets.left + 16;
}
