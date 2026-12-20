import { useCallback, useEffect, useRef, useState } from 'react';

export const DONE_PULSE_MS = 1300;

/** 완료 팝업 표시 상태. show() 연속 호출 시 타이머를 다시 시작한다. */
export function useDonePulse(): { pulseKey: number; visible: boolean; show: () => void } {
  const [pulseKey, setPulseKey] = useState(0);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setPulseKey((k) => k + 1);
    setVisible(true);
    timer.current = setTimeout(() => { timer.current = null; setVisible(false); }, DONE_PULSE_MS);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return { pulseKey, visible, show };
}
