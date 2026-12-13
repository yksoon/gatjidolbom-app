import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

/** 이 화면(탭)이 현재 포커스인지. 배너 재시도 타이머를 포커스 중에만 돌리기 위한 얇은 래퍼. */
export function useTabFocus(): boolean {
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return focused;
}
