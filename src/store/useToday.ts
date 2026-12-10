import { create } from 'zustand';
import { dateKey } from '@/domain/kst';

/** 화면들이 공유하는 "오늘"(KST 'YYYY-MM-DD'). 자정이 지나면 autoRefresh 의 onDayChange 가 갱신한다. */
interface TodayState {
  todayKey: string;
  setTodayKey(k: string): void;
}

export const useToday = create<TodayState>((set) => ({
  todayKey: dateKey(new Date()),
  setTodayKey: (k) => set({ todayKey: k }),
}));
