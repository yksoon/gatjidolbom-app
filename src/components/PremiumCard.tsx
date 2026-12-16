import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Button, Card, H2, Soft } from './ui';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { usePlan } from '@/store/selectors';
import { useIap } from '@/store/useIap';
import { t } from '@/i18n';

export const premiumPerks = (): string[] => [t('premium.perk1'), t('premium.perk2'), t('premium.perk3')];

/** 설정 탭의 프리미엄 카드: 한 번 결제로 영구 이용(비소모성). 가격은 StoreKit 이 알려 주는 값을 그대로 보여 준다. 구매 복원 버튼 필수(Apple). */
export function PremiumCard() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const plan = usePlan();
  const { supported, product, loadingProduct, busy, message, loadProduct, purchase, restore } = useIap();
  useEffect(() => {
    if (plan.tier === 'free') void loadProduct();
  }, [plan.tier, loadProduct]);

  if (plan.tier === 'paid') {
    return (
      <Card warm>
        <View style={styles.row}>
          <H2>{t('premium.title')}</H2>
          <Badge tone="solid" label={t('premium.active')} />
        </View>
        <Soft>{t('premium.activeDesc')}</Soft>
      </Card>
    );
  }
  return (
    <View testID="premium-card"><Card warm>
      <H2>{t('premium.titleOnce')}</H2>
      <View style={styles.perks}>
        {premiumPerks().map((p) => (
          <View key={p} style={styles.perk}>
            <Ionicons name="checkmark-circle" size={18} color={colors.sage} />
            <Text style={styles.perkText}>{p}</Text>
          </View>
        ))}
      </View>
      <Soft>{t('premium.onceDesc')}</Soft>
      {supported ? (
        <>
          <Button
            label={busy ? t('premium.processing') : product ? t('premium.buy', { price: product.displayPrice }) : loadingProduct ? t('premium.loadingPrice') : t('premium.priceFailed')}
            onPress={() => void purchase()}
            disabled={busy || !product}
            testID="iap-buy"
          />
          <Button label={t('premium.restore')} tone="ghost" icon="refresh-outline" onPress={() => void restore()} disabled={busy} testID="iap-restore" />
        </>
      ) : (
        <Soft>{t('premium.iphoneOnly')}</Soft>
      )}
      {message ? <Soft>{message}</Soft> : null}
    </Card></View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  perks: { gap: 6 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  perkText: { flex: 1, fontSize: 14, color: colors.text, fontWeight: '600' },
});
