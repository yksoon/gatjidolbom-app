import React, { useEffect } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';
import { useShortcutNotice } from '@/store/useShortcutNotice';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/**
 * 앱 아이콘 바로가기로 완료했을 때의 안내(오늘 탭 맨 위, 스크롤 안 첫 줄: 하단 탭·배너 광고와 겹치지 않고 완료 버튼과도 떨어져 있다).
 * 성공이면 '되돌리기'(44pt 이상) 포함 6초, 이미 완료·없는 일정·실패는 같은 자리에 문구만. 비교·재촉 문구 없음.
 * cold start 에서 늦게 마운트돼도 스토어에 보관된 안내를 1회 보여주고, 보인 시점부터 6초를 센다.
 */
export function ShortcutNotice() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const notice = useShortcutNotice((s) => s.notice);
  const userId = useAuth((s) => s.userId);
  const spaceId = useApp((s) => s.space?.id ?? null);
  const id = notice?.id;
  const expiresAt = notice?.expiresAt ?? null;
  const busy = notice?.busy ?? false;

  // 다른 계정·다른 공간으로 바뀌었으면 남기지 않는다
  useEffect(() => {
    useShortcutNotice.getState().clearIfStale({ userId, spaceId });
  }, [userId, spaceId, id]);

  // 화면에 보이면: 시작점 기록 + 스크린리더 안내(iOS 는 liveRegion 이 없어 announce 를 함께 쓴다)
  useEffect(() => {
    if (id === undefined) return;
    useShortcutNotice.getState().markShown(id);
    const msg = useShortcutNotice.getState().notice?.message;
    if (msg) AccessibilityInfo.announceForAccessibility?.(msg);
  }, [id]);

  // 6초 뒤 닫기(되돌리는 중에는 닫지 않는다)
  useEffect(() => {
    if (id === undefined || expiresAt === null || busy) return;
    const timer = setTimeout(() => useShortcutNotice.getState().dismiss(id), Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [id, expiresAt, busy]);

  if (!notice) return null;
  const ok = notice.kind === 'ok';
  return (
    <View style={[styles.box, ok ? styles.ok : styles.info]} testID="shortcut-notice" accessibilityLiveRegion="polite">
      <Ionicons name={ok ? 'checkmark-circle' : 'information-circle'} size={22} color={ok ? colors.primary : colors.textSoft} />
      <Text style={[styles.text, ok && styles.textOk]} testID="shortcut-notice-text">{notice.message}</Text>
      {notice.logId ? (
        <Pressable
          testID="shortcut-notice-undo"
          accessibilityRole="button"
          accessibilityLabel={`${t('quickActions.undo')}, ${notice.title ?? ''}`.replace(/, $/, '')}
          accessibilityState={{ disabled: notice.busy, busy: notice.busy }}
          disabled={notice.busy}
          hitSlop={{ top: 4, bottom: 4 }}
          onPress={() => {
            void useShortcutNotice.getState().undo({
              undoCheckin: (logId) => useApp.getState().undoCheckin(logId),
              stillLogged: (logId) => !!useApp.getState().logs?.some((l) => l.id === logId),
            });
          }}
          style={[styles.btn, notice.busy && { opacity: 0.5 }]}
        >
          <Text style={styles.btnText}>{t('quickActions.undo')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    box: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingLeft: 14, paddingRight: 8, minHeight: touch.min + 16, borderRadius: radius.lg, borderWidth: 1 },
    ok: { backgroundColor: colors.sageSoft, borderColor: colors.sageLine },
    info: { backgroundColor: colors.sand, borderColor: colors.border },
    text: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
    textOk: { color: colors.sageDark },
    btn: { minHeight: touch.min, minWidth: touch.min, paddingHorizontal: 14, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.sageLine, backgroundColor: colors.card },
    btnText: { color: colors.primary, fontWeight: '800', fontSize: 14 },
  });
