import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Button, Card, H2, Soft } from './ui';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { usePlan } from '@/store/selectors';
import { useIap } from '@/store/useIap';

export const PREMIUM_PERKS = ['광고 없이 편안하게', '돌봄 기록 아카이브 (30일 이전 기록·월간 리포트·더 깊이 돌아보기)', '돌봄 도우미(조부모·베이비시터) 추가'];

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
          <H2>프리미엄</H2>
          <Badge tone="solid" label="이용 중" />
        </View>
        <Soft>광고 제거와 돌봄 기록 아카이브를 이용하고 있어요. 가족 공간 전체에 적용돼요. 고마워요!</Soft>
      </Card>
    );
  }
  return (
    <View testID="premium-card"><Card warm>
      <H2>프리미엄 (한 번 결제, 평생 이용)</H2>
      <View style={styles.perks}>
        {PREMIUM_PERKS.map((p) => (
          <View key={p} style={styles.perk}>
            <Ionicons name="checkmark-circle" size={18} color={colors.sage} />
            <Text style={styles.perkText}>{p}</Text>
          </View>
        ))}
      </View>
      <Soft>한 번 결제하면 우리 가족 공간 전체에 평생 적용돼요. 구독이 아니라서 자동 갱신이 없어요.</Soft>
      {supported ? (
        <>
          <Button
            label={busy ? '처리 중…' : product ? `프리미엄 구매하기 · ${product.displayPrice}` : loadingProduct ? '가격 불러오는 중…' : '가격을 불러오지 못했어요'}
            onPress={() => void purchase()}
            disabled={busy || !product}
            testID="iap-buy"
          />
          <Button label="구매 복원" tone="ghost" icon="refresh-outline" onPress={() => void restore()} disabled={busy} testID="iap-restore" />
        </>
      ) : (
        <Soft>프리미엄 구매는 iPhone 앱에서 할 수 있어요.</Soft>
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
