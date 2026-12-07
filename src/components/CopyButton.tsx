import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Soft } from '@/components/ui';
import { copyText } from '@/lib/clipboard';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';

/** 복사 버튼. 클립보드를 쓸 수 없으면(HTTP 사설 IP 웹 등) 선택 가능한 텍스트 모달로 폴백한다. */
export function CopyButton({ text, label = '코드 복사', testID }: { text: string; label?: string; testID?: string }) {
  const { keyboardAppearance } = useTheme();
  const styles = useThemedStyles(makeStyles);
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
      <Button label={copied ? '복사했어요' : label} icon={copied ? 'checkmark' : 'copy-outline'} tone="ghost" onPress={onPress} testID={testID} />
      <Modal visible={manual} transparent animationType="fade" onRequestClose={() => setManual(false)}>
        <View style={styles.backdrop}>
          <View style={styles.box} testID="manual-copy-modal">
            <Text style={styles.title}>직접 복사해 주세요</Text>
            <Soft>이 환경에서는 자동 복사가 막혀 있어요. 아래 글자를 길게 눌러(또는 드래그해서) 복사해 주세요.</Soft>
            <TextInput testID="manual-copy-text" value={text} editable={false} selectTextOnFocus multiline keyboardAppearance={keyboardAppearance} style={styles.input} />
            <Pressable accessibilityRole="button" onPress={() => setManual(false)} style={styles.close} testID="manual-copy-close">
              <Text style={styles.closeText}>닫기</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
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
