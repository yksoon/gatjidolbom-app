import React, { useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { PaywallModal } from '@/components/PaywallModal';
import { Badge, Button, Card, H1, H2, Screen, Soft } from '@/components/ui';
import { POLICY_URLS } from '@/constants';
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL, SLOT_LABEL, TIME_SLOTS } from '@/domain/types';
import { resolveWeight, WEIGHT_MAX, WEIGHT_MIN, WEIGHT_STEP } from '@/domain/weights';
import { usePlan } from '@/store/selectors';
import { useApp } from '@/store/useApp';
import { colors, radius } from '@/theme';

export default function SettingsScreen() {
  const { space, members = [], weights = [], adjustWeight, setPlan, addMember, resetDemo, repoKind } = useApp();
  const plan = usePlan();
  const [copied, setCopied] = useState(false);
  const [paywall, setPaywall] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!space) return <Screen><Soft>불러오는 중이에요…</Soft></Screen>;
  const code = `GJ-${space.id.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMsg('복사하지 못했어요. 코드를 직접 길게 눌러 복사해 주세요.');
    }
  };
  const addCaregiver = async () => {
    if (plan.tier === 'free') return setPaywall(true);
    const err = await addMember('돌봄 도우미', 'caregiver');
    setMsg(err ?? '돌봄 도우미를 가족 공간에 초대했어요.');
  };
  const open = (url: string) => void Linking.openURL(url);

  return (
    <Screen>
      <H1>설정</H1>
      <Card>
        <H2>우리 가족</H2>
        {members.map((m) => (
          <View key={m.id} style={styles.rowBetween}>
            <Text style={styles.name}>{m.display_name}</Text>
            <Badge tone={m.role === 'parent' ? 'sage' : 'sand'} label={m.role === 'parent' ? '양육자' : '돌봄 도우미'} />
          </View>
        ))}
        <Soft>초대 코드를 상대방에게 알려 주면 같은 공간에서 함께 기록할 수 있어요.</Soft>
        <View style={styles.rowBetween}>
          <Text style={styles.code} testID="invite-code">{code}</Text>
          <Button label={copied ? '복사했어요 ✓' : '코드 복사'} tone="ghost" onPress={copy} testID="copy-invite" />
        </View>
        <Button label="＋ 돌봄 도우미 추가" tone="ghost" onPress={addCaregiver} testID="add-caregiver" />
        {plan.tier === 'free' ? <Soft>돌봄 도우미(조부모·베이비시터) 추가는 유료 아카이브에서 제공돼요.</Soft> : null}
        {msg ? <Soft>{msg}</Soft> : null}
      </Card>

      <Card>
        <H2>함께 정한 가중치</H2>
        <Soft>함께 정한 값이 돌봄 흐름 화면에 바로 반영돼요. 기본값은 야간 ×1.5, 외출(등·하원) ×1.3이에요. (0.5 ~ 3.0, 0.1 단위)</Soft>
        {CATEGORIES.map((cat) => (
          <View key={cat} style={styles.weightBox}>
            <Text style={styles.name}>{CATEGORY_EMOJI[cat]} {CATEGORY_LABEL[cat]}</Text>
            {TIME_SLOTS.map((slot) => {
              const v = resolveWeight(weights, cat, slot);
              return (
                <View key={slot} style={styles.rowBetween}>
                  <Soft>{SLOT_LABEL[slot]}</Soft>
                  <View style={styles.stepper}>
                    <Pressable testID={`weight-${cat}-${slot}-dec`} accessibilityLabel="줄이기" disabled={v <= WEIGHT_MIN} onPress={() => adjustWeight(cat, slot, -WEIGHT_STEP)} style={styles.stepBtn}><Text style={styles.stepText}>−</Text></Pressable>
                    <Text testID={`weight-${cat}-${slot}-value`} style={styles.value}>×{v.toFixed(1)}</Text>
                    <Pressable testID={`weight-${cat}-${slot}-inc`} accessibilityLabel="늘리기" disabled={v >= WEIGHT_MAX} onPress={() => adjustWeight(cat, slot, WEIGHT_STEP)} style={styles.stepBtn}><Text style={styles.stepText}>＋</Text></Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </Card>

      <Card warm>
        <H2>개발자 검증</H2>
        <Soft>결제 연동 전, 플랜별 화면(광고·아카이브)을 확인하는 용도예요. 저장소: {repoKind === 'supabase' ? 'Supabase' : '로컬 데모 데이터'}</Soft>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} testID="plan-label">{plan.tier === 'paid' ? '유료 아카이브(광고 제거)' : '무료 플랜(광고 포함)'}</Text>
            <Soft>plan_tier={space.plan_tier} · ads_removed={String(space.ads_removed)}</Soft>
          </View>
          <Switch testID="plan-toggle" value={plan.tier === 'paid'} onValueChange={(v) => setPlan(v ? 'paid' : 'free')} trackColor={{ true: colors.sage, false: colors.border }} />
        </View>
        {repoKind === 'local-mock' ? <Button label="데모 데이터 초기화" tone="ghost" onPress={resetDemo} testID="reset-demo" /> : null}
      </Card>

      <Card>
        <H2>약관 및 정책</H2>
        <Pressable onPress={() => open(POLICY_URLS.privacy)} testID="link-privacy"><Text style={styles.link}>개인정보처리방침 ›</Text></Pressable>
        <Pressable onPress={() => open(POLICY_URLS.terms)} testID="link-terms"><Text style={styles.link}>이용약관 ›</Text></Pressable>
        <Pressable onPress={() => open(POLICY_URLS.home)}><Text style={styles.link}>같이돌봄 소개 ›</Text></Pressable>
        <Soft>{Platform.OS === 'web' ? '웹 미리보기' : '앱'} · 같이돌봄 v1.0.0</Soft>
      </Card>
      <PaywallModal visible={paywall} feature="돌봄 도우미 추가" onClose={() => setPaywall(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  code: { fontSize: 20, fontWeight: '800', letterSpacing: 2, color: colors.sageDark },
  weightBox: { backgroundColor: colors.bg, borderRadius: radius.md, padding: 12, gap: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.sageSoft, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 18, color: colors.sageDark, fontWeight: '800' },
  value: { width: 52, textAlign: 'center', fontWeight: '800', color: colors.text },
  link: { color: colors.sageDark, fontWeight: '700', paddingVertical: 6 },
});
