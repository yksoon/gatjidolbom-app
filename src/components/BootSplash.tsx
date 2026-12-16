import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { BrandMark, BRAND, type BrandMarkAnim } from '@/components/BrandMark';
import { planSplash } from '@/lib/bootRoute';
import { nativeDriver, useReduceMotion } from '@/utils/motion';
import { useTheme, useThemeStore, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

export const splashCopy = (): string => t('common.splashCopy');
const HARD_CAP_MS = 12000;

/**
 * JS 스플래시(네이티브 스플래시 다음 단계). 세션 검증과 병렬로 돌고, 검증이 끝나고 최소 시간이 지나면 페이드아웃한다.
 * 첫 실행: 두 사람의 머리 -> 팔(하트) -> 아이가 살짝 튀어오름 -> 카피. 재방문/웹/동작 줄이기: 짧은 페이드.
 */
export function BootSplash({ ready, returning }: { ready: boolean; returning: boolean | null }) {
  const reduce = useReduceMotion();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const hydrated = useThemeStore((s) => s.hydrated);
  // 네이티브 스플래시(크림)에서 시작해, 저장된 테마가 다크면 배경을 부드럽게 어두운 색으로 잇는다.
  const [tint] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!hydrated) return;
    Animated.timing(tint, { toValue: isDark ? 1 : 0, duration: 260, useNativeDriver: false }).start();
  }, [hydrated, isDark, tint]);
  const [gone, setGone] = useState(false);
  const [minDone, setMinDone] = useState(false);
  const [forced, setForced] = useState(false);
  const [v] = useState<BrandMarkAnim & { copy: Animated.Value; overlay: Animated.Value; breath: Animated.Value }>(() => ({
    heads: new Animated.Value(0),
    hearts: new Animated.Value(0),
    child: new Animated.Value(0),
    copy: new Animated.Value(0),
    overlay: new Animated.Value(1),
    breath: new Animated.Value(0),
  }));
  const started = useRef(false);
  const go = returning !== null && reduce !== null;
  const plan = go ? planSplash({ returning: !!returning, web: Platform.OS === 'web', reduceMotion: !!reduce }) : null;

  useEffect(() => {
    if (!plan || started.current) return;
    started.current = true;
    const d = nativeDriver;
    const t = (value: Animated.Value, to: number, duration: number, delay = 0, easing = Easing.out(Easing.cubic)) =>
      Animated.timing(value, { toValue: to, duration, delay, easing, useNativeDriver: d });
    let anim: Animated.CompositeAnimation;
    if (plan.sequence) {
      anim = Animated.parallel([
        t(v.heads, 1, 420),
        t(v.hearts, 1, 520, 380),
        Animated.sequence([Animated.delay(820), Animated.spring(v.child, { toValue: 1, bounciness: 14, speed: 10, useNativeDriver: d })]),
        t(v.copy, 1, 420, 980),
      ]);
    } else {
      // 완성된 로고가 부드럽게 나타남
      anim = Animated.parallel([
        Animated.timing(v.heads, { toValue: 1, duration: 1, useNativeDriver: d }),
        Animated.timing(v.hearts, { toValue: 1, duration: 1, useNativeDriver: d }),
        Animated.timing(v.child, { toValue: 1, duration: 1, useNativeDriver: d }),
        t(v.copy, 1, 240),
      ]);
    }
    anim.start(({ finished }) => {
      if (!finished || !plan.sequence) return;
      // 검증이 길어지면 은은하게 숨 쉬듯 대기
      Animated.loop(
        Animated.sequence([
          Animated.timing(v.breath, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: d }),
          Animated.timing(v.breath, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: d }),
        ]),
      ).start();
    });
    const timer = setTimeout(() => setMinDone(true), plan.minMs);
    return () => clearTimeout(timer);
  }, [plan, v]);

  useEffect(() => {
    const cap = setTimeout(() => setForced(true), HARD_CAP_MS);
    return () => clearTimeout(cap);
  }, []);

  const hide = forced || (minDone && ready && hydrated);
  useEffect(() => {
    if (!hide) return;
    Animated.timing(v.overlay, { toValue: 0, duration: plan?.sequence ? 320 : 200, useNativeDriver: nativeDriver }).start(() => setGone(true));
  }, [hide, plan?.sequence, v]);

  if (gone) return null;
  return (
    <Animated.View style={[styles.root, { opacity: v.overlay }]} pointerEvents="auto" testID="boot-splash">
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint.interpolate({ inputRange: [0, 1], outputRange: [BRAND.cream, colors.bg] }) }]} />
      <Animated.View style={{ alignItems: 'center', gap: 20, transform: [{ scale: v.breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }] }}>
        <BrandMark size={176} anim={v} />
        <Animated.Text style={[styles.copy, { opacity: v.copy }]}>{splashCopy()}</Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  copy: { fontSize: 17, fontWeight: '700', color: colors.text, letterSpacing: -0.2 },
});
