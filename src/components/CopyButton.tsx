import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Soft } from '@/components/ui';
import { copyText } from '@/lib/clipboard';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** 복사 버튼. 클립보드를 쓸 수 없으면(HTTP 사설 IP 웹 등) 선택 가능한 텍스트 모달로 폴백한다. */
export function CopyButton({ text, label = t('common.copyCode'), testID }: { text: string; label?: string; testID?: string }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const onPress = async () => {
    const r = await copyText(text);
    if (r === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      setManual(true);
    }
  };
  return (
    <>
      <Button label={copied ? t('common.copied') : label} icon={copied ? 'checkmark' : 'copy-outline'} tone="ghost" onPress={onPress} testID={testID} />
      <ManualCopyModal visible={manual} text={text} onClose={() => setManual(false)} />
    </>
  );
}

/** 클립보드 실패 시 보여 주는 선택 가능한 텍스트 모달 (CopyButton·ShareButton 공용). */
export function ManualCopyModal({ visible, text, onClose }: { visible: boolean; text: string; onClose: () => void }) {
  const { keyboardAppearance } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <View style={styles.backdrop}>
          <View style={styles.box} testID="manual-copy-modal">
            <Text style={styles.title}>{t('common.copyManualTitle')}</Text>
            <Soft>{t('common.copyManualBody')}</Soft>
            <TextInput testID="manual-copy-text" value={text} editable={false} selectTextOnFocus multiline keyboardAppearance={keyboardAppearance} style={styles.input} />
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.close} testID="manual-copy-close">
              <Text style={styles.closeText}>{t('common.close')}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
  );
}

const makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', padding: 24 },
  box: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 10 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, fontSize: 22, fontWeight: '800', letterSpacing: 2, color: colors.primary, backgroundColor: colors.bg },
  close: { minHeight: touch.min, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: colors.primary, fontWeight: '700', fontSize: 15 },
});
