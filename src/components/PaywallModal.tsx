import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from './ui';
import { colors, radius } from '@/theme';

/** 구형 Modal 속성(statusBarTranslucent 등)은 쓰지 않는다. */
export function PaywallModal({ visible, feature, onClose, onUpgrade }: { visible: boolean; feature: string; onClose: () => void; onUpgrade?: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} testID="paywall-modal" onPress={() => {}}>
          <Text style={styles.emoji}>🌿</Text>
          <Text style={styles.title}>{feature}은 유료 아카이브에서 볼 수 있어요</Text>
          <Text style={styles.body}>
            무료 플랜에서는 최근 30일의 돌봄 기록을 보여 드려요. 유료 아카이브는 광고 없이,
            더 오래된 기록과 월간 맥락 리포트로 우리 가족의 흐름을 천천히 돌아볼 수 있게 해 줘요.
          </Text>
          <View style={{ gap: 8, alignSelf: 'stretch' }}>
            {onUpgrade ? <Button label="유료 아카이브 살펴보기" tone="coral" onPress={onUpgrade} testID="paywall-upgrade" /> : null}
            <Button label="나중에 볼게요" tone="ghost" onPress={onClose} testID="paywall-close" />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(58,54,48,0.4)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: colors.bg, borderRadius: radius.lg, padding: 22, gap: 12, alignItems: 'center', width: '100%', maxWidth: 420 },
  emoji: { fontSize: 36 },
  title: { fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center' },
  body: { fontSize: 14, color: colors.textSoft, lineHeight: 21, textAlign: 'center' },
});
