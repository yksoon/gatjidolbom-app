import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { timeLabel } from '@/domain/kst';

/** 공간 시간대 기준 현재 'HH:mm'. 다음 분 경계에 맞춰 갱신하고, 앱이 active 로 돌아오면 즉시 갱신한다. */
export function useNowHHmm(): string {
  const [now, setNow] = useState(() => timeLabel(new Date()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      setNow(timeLabel(new Date()));
      timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    };
    timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setNow(timeLabel(new Date()));
    });
    return () => {
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return now;
}
