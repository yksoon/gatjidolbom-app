import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet, Button } from './ui';
import { PREMIUM_PERKS } from './PremiumCard';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

const PERKS = PREMIUM_PERKS;

/** 페이월 바텀시트. 구형 Modal 속성은 쓰지 않는다. (testID 유지: paywall-modal / paywall-upgrade / paywall-close) */
export function PaywallModal({ visible, feature, onClose, onUpgrade }: { visible: boolean; feature: string; onClose: () => void; onUpgrade?: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="paywall-modal">
      <View style={styles.icon}><Ionicons name="leaf" size={28} color={colors.primary} /></View>
      <Text style={styles.title}>{feature}은 프리미엄에서 이용할 수 있어요</Text>
      <Text style={styles.body}>무료 플랜에서는 최근 30일의 돌봄 기록을 보여 드려요. 한 번 결제로 평생 이용하며 우리 가족의 흐름을 천천히 돌아보세요.</Text>
      <View style={styles.perks}>
        {PERKS.map((p) => (
          <View key={p} style={styles.perk}>
            <Ionicons name="checkmark-circle" size={20} color={colors.sage} />
            <Text style={styles.perkText}>{p}</Text>
          </View>
        ))}
      </View>
      <View style={{ gap: 8, marginTop: 4 }}>
        {onUpgrade ? <Button label="프리미엄 살펴보기" onPress={onUpgrade} testID="paywall-upgrade" /> : null}
        <Button label="나중에 볼게요" tone="ghost" onPress={onClose} testID="paywall-close" />
      </View>
    </BottomSheet>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  icon: { alignSelf: 'center', width: 56, height: 56, borderRadius: 28, backgroundColor: colors.sageSoft, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center' },
  body: { fontSize: 14, color: colors.textSoft, lineHeight: 21, textAlign: 'center' },
  perks: { gap: 8, backgroundColor: colors.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.border },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  perkText: { fontSize: 14, color: colors.text, fontWeight: '600' },
});
