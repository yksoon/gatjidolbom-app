import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui';
import { CheckinIllustration, ReactionIllustration, RecordsIllustration } from '@/components/welcome/Illustrations';
import { WELCOME_SLIDES } from '@/lib/welcomeSlides';
import { useAuth } from '@/store/useAuth';
import { touch, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

const ART = { checkin: CheckinIllustration, reaction: ReactionIllustration, records: RecordsIllustration } as const;

/** 처음 한 번 보는 소개 화면. 가로 스와이프 3장, 건너뛰기/시작하기 -> 로그인. */
export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(makeStyles);
  const { width } = useWindowDimensions();
  const markSeen = useAuth((s) => s.markWelcomeSeen);
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [page, setPage] = useState(0);
  const last = page === WELCOME_SLIDES.length - 1;

  // 접기/펴기로 폭이 바뀌면 현재 페이지 위치를 유지한다.
  useEffect(() => {
    ref.current?.scrollTo({ x: page * Math.max(width, 1), animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  const finish = async () => {
    await markSeen();
    router.replace('/login');
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));
    if (i !== page && i >= 0 && i < WELCOME_SLIDES.length) setPage(i);
  };
  const next = () => {
    if (last) return void finish();
    ref.current?.scrollTo({ x: width * (page + 1), animated: true });
    setPage(page + 1);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16), paddingLeft: insets.left, paddingRight: insets.right }]} testID="welcome-screen">
      <View style={styles.top}>
        <Pressable testID="welcome-skip" accessibilityRole="button" accessibilityLabel={t('welcome.skip')} onPress={() => void finish()} style={styles.skip} hitSlop={8}>
          <Text style={styles.skipText}>{t('welcome.skip')}</Text>
        </Pressable>
      </View>
      <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16} style={{ flex: 1 }} testID="welcome-pager">
        {WELCOME_SLIDES.map((s) => {
          const Art = ART[s.key];
          return (
            <ScrollView key={s.key} style={{ width }} contentContainerStyle={styles.page} testID={`welcome-slide-${s.key}`}>
              <Art />
              <Text style={styles.title}>{s.title}</Text>
              <Text style={styles.body}>{s.body}</Text>
            </ScrollView>
          );
        })}
      </ScrollView>
      <View style={styles.dots} accessibilityRole="progressbar" accessibilityLabel={`${page + 1} / ${WELCOME_SLIDES.length}`}>
        {WELCOME_SLIDES.map((s, i) => (
          <View key={s.key} testID={`welcome-dot-${i}`} style={[styles.dot, i === page && styles.dotOn]} />
        ))}
      </View>
      <View style={styles.footer}>
        <Button label={last ? t('onboarding.start') : t('welcome.next')} onPress={next} testID={last ? 'welcome-start' : 'welcome-next'} />
      </View>
    </View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { height: touch.comfy, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 12 },
  skip: { minHeight: touch.min, minWidth: touch.min, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  skipText: { fontSize: 15, fontWeight: '700', color: colors.textSoft },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 14 },
  title: { fontSize: 24, fontWeight: '900', color: colors.text, textAlign: 'center', marginTop: 12 },
  body: { fontSize: 16, lineHeight: 24, color: colors.textSoft, textAlign: 'center', maxWidth: 340 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 14 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { width: 22, backgroundColor: colors.primary },
  footer: { paddingHorizontal: 24 },
});
