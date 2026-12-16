import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { radius, touch, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** 웹/iOS/Android 공통 확인 대화상자(Alert.alert 는 웹에서 동작하지 않는다). 광고는 넣지 않는다. */
export function ConfirmDialog({ visible, title, message, confirmLabel, cancelLabel = t('common.cancel'), tone = 'default', onConfirm, onCancel }: {
  visible: boolean; title: string; message?: string; confirmLabel: string; cancelLabel?: string;
  tone?: 'default' | 'destructive'; onConfirm: () => void; onCancel: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.scrim, { paddingLeft: 24 + insets.left, paddingRight: 24 + insets.right }]} testID="confirm-dialog">
        <View style={styles.box} accessibilityViewIsModal>
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <View style={styles.actions}>
            <Pressable testID="confirm-cancel" accessibilityRole="button" onPress={onCancel} style={[styles.btn, styles.cancel]}>
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable testID="confirm-ok" accessibilityRole="button" onPress={onConfirm} style={[styles.btn, tone === 'destructive' ? styles.danger : styles.primary]}>
              <Text style={tone === 'destructive' ? styles.dangerText : styles.primaryText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 24 },
  box: { width: '100%', maxWidth: 360, backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 10, borderWidth: 1, borderColor: colors.border },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  message: { fontSize: 14, color: colors.textSoft, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  btn: { flex: 1, minHeight: touch.min, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  cancel: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  cancelText: { fontSize: 14, fontWeight: '700', color: colors.text },
  primary: { backgroundColor: colors.primary },
  primaryText: { fontSize: 14, fontWeight: '800', color: colors.onPrimary },
  danger: { backgroundColor: colors.coral },
  dangerText: { fontSize: 14, fontWeight: '800', color: colors.onCoral },
});
