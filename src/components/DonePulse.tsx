import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radius, useTheme, useThemedStyles, type Theme } from '@/theme';
import { CONTENT_MAX_WIDTH } from '@/theme/layout';
import { nativeDriver, useReduceMotion } from '@/utils/motion';

const FADE_IN = 120;
const FADE_OUT = 200;

/**
 * 완료 직후 잠깐 뜨는 카드(화면 정중앙). 중립 문구만 쓰고 이름·횟수·비교는 표시하지 않는다.
 * 유지 시간(1300ms)은 useDonePulse 가 정하고, 숨겨질 때 200ms 페이드아웃 후 언마운트한다.
 */
export function DonePulse({ visible, pulseKey, label }: { visible: boolean; pulseKey: number; label: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduce = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(0));
  const [shift] = useState(() => new Animated.Value(0.9));
  const [mounted, setMounted] = useState(visible);
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) setMounted(true);
  }

  useEffect(() => {
    if (visible) AccessibilityInfo.announceForAccessibility(label);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, pulseKey]);

  useEffect(() => {
    if (visible) {
      opacity.stopAnimation();
      shift.stopAnimation();
      if (reduce) {
        opacity.setValue(1);
        shift.setValue(1);
        return;
      }
      opacity.setValue(0);
      shift.setValue(0.9);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: FADE_IN, useNativeDriver: nativeDriver }),
        Animated.timing(shift, { toValue: 1, duration: FADE_IN, useNativeDriver: nativeDriver }),
      ]).start();
      return;
    }
    if (reduce) {
      opacity.setValue(0);
      return;
    }
    Animated.timing(opacity, { toValue: 0, duration: FADE_OUT, useNativeDriver: nativeDriver }).start(({ finished }) => {
      if (finished) setMounted(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, pulseKey, reduce]);

  if (!visible && (!mounted || reduce)) return null;
  return (
    <View pointerEvents="none" style={styles.wrap}>
      <Animated.View
        testID="done-pulse"
        pointerEvents="none"
        accessibilityLiveRegion="polite"
        style={[styles.pill, { opacity, transform: [{ scale: shift }] }]}
      >
        <Ionicons name="checkmark-circle" size={44} color={colors.primary} />
        <Text style={styles.text} numberOfLines={2}>{label}</Text>
      </Animated.View>
    </View>
  );
}

const makeStyles = ({ colors, shadow }: Theme) =>
  StyleSheet.create({
    wrap: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
    pill: {
      alignItems: 'center',
      gap: 10,
      maxWidth: Math.min(CONTENT_MAX_WIDTH, 280),
      minWidth: 160,
      paddingHorizontal: 28,
      paddingVertical: 22,
      borderRadius: radius.lg,
      backgroundColor: colors.sageSoft,
      borderWidth: 1,
      borderColor: colors.sageLine,
      ...shadow.card,
    },
    text: { color: colors.sageDark, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  });
