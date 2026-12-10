import { createContext, useContext } from 'react';

/** 탭 레일 안쪽(레일 폭이 이미 빠진 영역)이면 true: 이때 오른쪽 inset 을 다시 적용하지 않는다. */
export const InRailContext = createContext(false);
export const useInRail = (): boolean => useContext(InRailContext);
