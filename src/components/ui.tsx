import React, { useEffect, useRef, useState } from 'react';
import { refreshHaptic } from '@/native/haptics';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BannerAdSlot } from '@/components/BannerAdSlot';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { CONTENT_MAX_WIDTH, CORNER_PAD, SPLIT_GAP, SPLIT_MAX_WIDTH } from '@/theme/layout';
import { useLayoutMode } from '@/hooks/useLayoutMode';
import { useInRail } from '@/hooks/railContext';
import { t } from '@/i18n';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * 키보드 회피 방식.
 * - iOS: ScrollView.automaticallyAdjustKeyboardInsets 가 인셋과 포커스 스크롤을 처리하므로 KAV 는 끈다(중복 방지).
 * - Android(Edge-to-Edge): adjustResize 가 동작하지 않으므로 KAV padding 으로 키보드 높이만큼 비운다.
 * - 웹: 브라우저가 처리한다.
 */
export const screenAvoidProps = { enabled: Platform.OS === 'android', behavior: 'padding' as const };

/** 인셋은 react-native-safe-area-context 로만 처리한다 (Edge-to-Edge). */
export function Screen({ children, header, scroll = true, banner = false, onRefresh, refreshing, aside, overlay, onTouchStart, scrollToTopKey }: { children: React.ReactNode; header?: React.ReactNode; scroll?: boolean; banner?: boolean; onRefresh?: () => Promise<void>; refreshing?: boolean; aside?: React.ReactNode; overlay?: React.ReactNode; onTouchStart?: () => void; scrollToTopKey?: number | null }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { split, rail, railWidth } = useLayoutMode();
  const inRail = useInRail();
  // scrollToTopKey 가 새 값(안내 id 등)으로 바뀌면 스크롤 영역을 맨 위로 올린다(스크롤이 내려간 채 열려도 맨 위 안내가 보이게)
  const mainRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const leftRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const rightRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (scrollToTopKey == null) return;
    for (const r of [mainRef, leftRef, rightRef]) r.current?.scrollTo({ y: 0, animated: false });
  }, [scrollToTopKey]);
  const scrollProps = {
    keyboardShouldPersistTaps: 'handled' as const,
    keyboardDismissMode: Platform.OS === 'ios' ? ('interactive' as const) : ('on-drag' as const),
    automaticallyAdjustKeyboardInsets: Platform.OS === 'ios',
    refreshControl: onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={() => { refreshHaptic(); return onRefresh(); }} tintColor={colors.primary} colors={[colors.primary]} progressBackgroundColor={colors.card} /> : undefined,
  };
  const useSplit = split && scroll && aside != null;
  const corner = rail || split;
  const baseLeft = useSplit && inRail ? Math.max(insets.left, railWidth) : insets.left;
  return (
    <KeyboardAvoidingView style={[styles.screen, { paddingTop: corner ? Math.max(insets.top, CORNER_PAD) : insets.top, paddingLeft: corner ? Math.max(baseLeft, CORNER_PAD) : baseLeft, paddingRight: inRail ? 0 : insets.right, paddingBottom: rail ? insets.bottom : 0 }]} {...screenAvoidProps} onTouchStart={onTouchStart}>
      {header}
      {useSplit ? (
        // 분할: 1:1 두 열(힌지가 거터에 떨어짐), 각 열 독립 스크롤. 배너는 두 열 아래 한 곳.
        <View style={styles.splitRow}>
          <ScrollView ref={leftRef} testID="split-left" style={styles.splitCol} contentContainerStyle={[styles.splitContent, banner && styles.contentWithBanner]} {...scrollProps}>{aside}</ScrollView>
          <ScrollView ref={rightRef} testID="split-right" style={styles.splitCol} contentContainerStyle={[styles.splitContent, banner && styles.contentWithBanner]} {...scrollProps}>{children}</ScrollView>
        </View>
      ) : scroll ? (
        <ScrollView ref={mainRef} contentContainerStyle={[styles.content, banner && styles.contentWithBanner]} {...scrollProps}>
          {aside}
          {children}
        </ScrollView>
      ) : (
        <View style={styles.content}>{aside}{children}</View>
      )}
      {overlay ? <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>{overlay}</View> : null}
      {/* 메인 탭 최하단 배너(free 전용). 스크롤 밖 고정 + 콘텐츠와 여백을 둬 체크인 버튼 근처 오터치를 막는다. */}
      {banner ? <BannerAdSlot /> : null}
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style, warm }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; warm?: boolean }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return <View style={[styles.card, warm && { backgroundColor: colors.cardWarm }, style]}>{children}</View>;
}

export function H1({ children }: { children: React.ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return <Text style={styles.h1}>{children}</Text>;
}
export function H2({ children }: { children: React.ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return <Text style={styles.h2}>{children}</Text>;
}
export function Soft({ children, style, testID }: { children: React.ReactNode; style?: object; testID?: string }) {
  const styles = useThemedStyles(makeStyles);
  return <Text testID={testID} style={[styles.soft, style]}>{children}</Text>;
}

export type BadgeTone = 'sage' | 'coral' | 'sand' | 'solid' | 'accent' | 'honey';
export function Badge({ label, tone = 'sage', icon, testID, numberOfLines, square }: { label: string; tone?: BadgeTone; icon?: IconName; testID?: string; numberOfLines?: number; square?: boolean }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const bg = tone === 'sage' ? colors.sageSoft : tone === 'coral' ? colors.coralSoft : tone === 'solid' ? colors.primary : tone === 'accent' ? colors.accent : tone === 'honey' ? colors.accentSoft : colors.sand;
  const fg = tone === 'sage' ? colors.sageDark : tone === 'coral' ? colors.coralDark : tone === 'solid' ? colors.onPrimary : tone === 'accent' ? colors.onAccent : tone === 'honey' ? colors.accentText : colors.text;
  return (
    <View testID={testID} style={[styles.badge, square && styles.badgeSquare, { backgroundColor: bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={fg} /> : null}
      <Text style={[styles.badgeText, { color: fg }]} numberOfLines={numberOfLines}>{label}</Text>
    </View>
  );
}

export function Chip({ label, selected, onPress, testID, tone = 'sage', icon, accessibilityLanguage }: { label: string; selected?: boolean; onPress?: () => void; testID?: string; tone?: 'sage' | 'coral'; icon?: IconName; accessibilityLanguage?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const on = tone === 'sage' ? colors.primary : colors.coral;
  const onFg = tone === 'sage' ? colors.onPrimary : colors.onCoral;
  return (
    <Pressable
      testID={testID}
      accessibilityLanguage={accessibilityLanguage}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: on, borderColor: on }]}
    >
      {icon ? <Ionicons name={icon} size={15} color={selected ? onFg : colors.textSoft} /> : null}
      <Text style={[styles.chipText, selected && { color: onFg }]}>{label}</Text>
    </Pressable>
  );
}

export function Button({ label, onPress, tone = 'sage', testID, disabled, icon }: { label: string; onPress?: () => void; tone?: 'sage' | 'coral' | 'ghost' | 'danger'; testID?: string; disabled?: boolean; icon?: IconName }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const bg = tone === 'sage' ? colors.primary : tone === 'coral' ? colors.coral : tone === 'danger' ? colors.coralDark : 'transparent';
  const fg = tone === 'ghost' ? colors.primary : tone === 'sage' ? colors.onPrimary : colors.onCoral;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, { backgroundColor: bg, opacity: pressed || disabled ? 0.7 : 1 }, tone === 'ghost' && { borderWidth: 1, borderColor: colors.border }]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

/** 44px 이상 터치 영역을 보장하는 아이콘 버튼. */
export function IconButton({ name, label, onPress, testID, color, size = 22, bg, disabled }: { name: IconName; label: string; onPress?: () => void; testID?: string; color?: string; size?: number; bg?: string; disabled?: boolean }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={disabled ? { disabled: true } : undefined}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.iconBtn, bg ? { backgroundColor: bg } : null, { opacity: disabled ? 0.45 : pressed ? 0.6 : 1 }]}
    >
      <Ionicons name={name} size={size} color={color ?? colors.textSoft} />
    </Pressable>
  );
}

/** 부드러운 등장 효과 (웹/네이티브 공통, 네이티브 드라이버는 네이티브에서만). */
export function FadeIn({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 240, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [v]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/**
 * 바텀시트. Modal(transparent) + 페이드 백드롭 + 슬라이드 업.
 * Edge-to-Edge: 구형 Modal 속성(statusBarTranslucent 등)은 쓰지 않고 인셋은 safe-area-context 로 처리한다.
 */
export function BottomSheet({ visible, onClose, children, testID, title, bare }: { visible: boolean; onClose: () => void; children: React.ReactNode; testID?: string; title?: string; bare?: boolean }) {
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(makeStyles);
  const { height: winH } = useWindowDimensions();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (visible) {
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start();
    }
  }, [visible, v]);
  // 시트 최대 높이는 화면 기준(상단 인셋 + 여백 제외). 키보드가 올라오면 KAV padding 이 공간을 줄이고 시트는 flexShrink 로 줄어든다.
  const maxH = Math.max(280, winH - insets.top - 24);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdropFill}>
        {/* 백드롭 탭은 형제 Pressable 로 처리한다. 시트를 Pressable 로 감싸면 스크롤 터치와 responder 가 경쟁한다. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} />
        <KeyboardAvoidingView style={[styles.backdrop, { paddingLeft: insets.left, paddingRight: insets.right }]} behavior="padding" enabled={Platform.OS !== 'web'} pointerEvents="box-none">
          <Animated.View style={[styles.sheetWrap, { maxHeight: maxH, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }] }]}>
            <View testID={testID} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
              <View style={styles.handle} />
              {title ? <Text style={styles.sheetTitle}>{title}</Text> : null}
              {bare ? children : (
                <ScrollView testID="sheet-scroll" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ gap: 8 }} style={styles.sheetScroll}>
                  {children}
                </ScrollView>
              )}
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

/** BottomSheet(bare) 안에서 쓰는 본문: 스크롤 영역 + 하단 고정 footer(저장·취소 등). */
export function SheetBody({ children, footer, scrollRef }: { children: React.ReactNode; footer?: React.ReactNode; scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>> }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <>
      <ScrollView ref={scrollRef} testID="sheet-scroll" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ gap: 8, paddingBottom: 8 }} style={styles.sheetScroll}>
        {children}
      </ScrollView>
      {footer ? <View testID="sheet-footer" style={styles.sheetFooter}>{footer}</View> : null}
    </>
  );
}

const makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32, gap: 12, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
  contentWithBanner: { paddingBottom: 56 },
  splitRow: { flex: 1, flexDirection: 'row', gap: SPLIT_GAP, width: '100%', maxWidth: SPLIT_MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 16 },
  splitCol: { flex: 1 },
  splitContent: { paddingTop: 16, paddingBottom: 32, gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 8, ...shadow.card },
  h1: { fontSize: 24, fontWeight: '800', color: colors.text },
  h2: { fontSize: 17, fontWeight: '700', color: colors.text },
  soft: { fontSize: 13, color: colors.textSoft, lineHeight: 19 },
  // 긴 번역(es·ja)에서 잘리지 않게: 텍스트는 flexShrink 로 줄바꿈 허용, 컨테이너는 부모 폭을 넘지 않음
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 3, minHeight: 24, borderRadius: radius.pill, alignSelf: 'flex-start', maxWidth: '100%' },
  badgeSquare: { borderRadius: 8, paddingHorizontal: 8 },
  badgeText: { fontSize: 12, lineHeight: 16, fontWeight: '700', flexShrink: 1 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: touch.min, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center', maxWidth: '100%' },
  chipText: { fontSize: 14, color: colors.text, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  btn: { flexDirection: 'row', gap: 6, minHeight: touch.comfy, paddingHorizontal: 18, paddingVertical: 8, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  iconBtn: { width: touch.min, height: touch.min, borderRadius: touch.min / 2, alignItems: 'center', justifyContent: 'center' },
  backdropFill: { flex: 1, backgroundColor: colors.scrim },
  backdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheetWrap: { width: '100%', maxWidth: 560, flexShrink: 1 },
  sheetScroll: { flexShrink: 1, flexGrow: 0 },
  sheetFooter: { gap: 8, paddingTop: 8 },
  sheet: { backgroundColor: colors.bg, paddingHorizontal: 20, paddingTop: 10, gap: 8, borderTopLeftRadius: 26, borderTopRightRadius: 26, width: '100%', flexShrink: 1 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 6 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 4 },
});
