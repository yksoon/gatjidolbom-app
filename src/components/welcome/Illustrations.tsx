import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { nativeDriver, useReduceMotion } from '@/utils/motion';
import { radius, useTheme, useThemedStyles, type Palette, type Theme } from '@/theme';
import { t } from '@/i18n';

/** 0 -> 1 로 반복 재생되는 값. 동작 줄이기면 완성 상태(1)로 고정. 위젯 해제 시 정지. */
function useLoop(total: number, reduce: boolean | null, useNative: boolean): Animated.Value {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce === null) return;
    if (reduce) {
      v.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: total, easing: Easing.out(Easing.cubic), useNativeDriver: useNative }),
        Animated.delay(1400),
        Animated.timing(v, { toValue: 0, duration: 300, useNativeDriver: useNative }),
        Animated.delay(300),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, reduce, total, useNative]);
  return v;
}

/** 1) 체크인 카드가 체크되는 모습 */
export function CheckinIllustration() {
  const { colors, shadow } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduce = useReduceMotion();
  const v = useLoop(900, reduce, nativeDriver);
  return (
    <View style={styles.stage} testID="welcome-art-1">
      <View style={[styles.card, shadow.card]}>
        <Ionicons name="moon-outline" size={26} color={colors.sageDark} />
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{t('welcome.illDawnFeed')}</Text>
          <Text style={styles.cardSub}>03:00</Text>
        </View>
        <View style={styles.checkWrap}>
          <Animated.View style={[styles.checkFill, { opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.2, 1] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]} />
          <Animated.View style={{ opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }), transform: [{ scale: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.2, 0.2, 1] }) }] }}>
            <Ionicons name="checkmark" size={26} color={colors.onPrimary} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const chipsFor = (colors: Palette) => [
  { emoji: '💛', get label() { return t('reactions.heart'); }, bg: colors.coralSoft },
  { emoji: '👏', get label() { return t('reactions.thanks'); }, bg: colors.sageSoft },
  { emoji: '🌙', get label() { return t('reactions.night_hug'); }, bg: colors.sand },
];

/** 2) 리액션 칩이 톡톡 떠오름 */
export function ReactionIllustration() {
  const styles = useThemedStyles(makeStyles);
  const CHIPS = chipsFor(useTheme().colors);
  const reduce = useReduceMotion();
  const v = useLoop(1200, reduce, nativeDriver);
  return (
    <View style={styles.stage} testID="welcome-art-2">
      <View style={{ gap: 12, alignItems: 'center' }}>
        {CHIPS.map((c, i) => {
          const a = i * 0.22;
          const style = {
            opacity: v.interpolate({ inputRange: [a, a + 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [{ translateY: v.interpolate({ inputRange: [a, a + 0.3], outputRange: [18, 0], extrapolate: 'clamp' }) }],
          } as const;
          return (
            <Animated.View key={c.label} style={[styles.chip, { backgroundColor: c.bg }, style]}>
              <Text style={styles.chipEmoji}>{c.emoji}</Text>
              <Text style={styles.chipText}>{c.label}</Text>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

/** 3) 엄마-아빠 밸런스 게이지가 천천히 채워짐 (정답·순위 없이 흐름만) */
export function BalanceIllustration() {
  const { colors, shadow } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduce = useReduceMotion();
  const v = useLoop(1800, reduce, false);
  const left = v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '54%'] });
  return (
    <View style={styles.stage} testID="welcome-art-3">
      <View style={[styles.gaugeCard, shadow.card]}>
        <View style={styles.gaugeLabels}>
          <Text style={[styles.who, { color: colors.coralDark }]}>{t('common.mom')}</Text>
          <Text style={[styles.who, { color: colors.sageDark }]}>{t('common.dad')}</Text>
        </View>
        <View style={styles.track}>
          <Animated.View style={{ width: left, height: '100%', backgroundColor: colors.pastelA }} />
          <View style={{ flex: 1, backgroundColor: colors.sage, opacity: 0.55 }} />
        </View>
        <Text style={styles.gaugeNote}>{t('welcome.illGaugeNote')}</Text>
      </View>
    </View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  stage: { height: 210, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  card: { width: 280, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  cardSub: { fontSize: 13, color: colors.textSoft, marginTop: 2 },
  checkWrap: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 2, borderColor: colors.sage },
  checkFill: { ...StyleSheet.absoluteFill, borderRadius: 22, backgroundColor: colors.primary },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, height: 44, borderRadius: 999 },
  chipEmoji: { fontSize: 20 },
  chipText: { fontSize: 15, fontWeight: '700', color: colors.text },
  gaugeCard: { width: 290, backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, gap: 10, borderWidth: 1, borderColor: colors.border },
  gaugeLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  who: { fontSize: 14, fontWeight: '800' },
  track: { height: 18, borderRadius: 9, overflow: 'hidden', flexDirection: 'row', backgroundColor: colors.sand },
  gaugeNote: { fontSize: 12, color: colors.textSoft, textAlign: 'center' },
});
