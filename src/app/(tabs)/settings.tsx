import React, { useState } from 'react';
import { Keyboard, Linking, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { AdDiagModal } from '@/components/AdDiagModal';
import { CopyButton } from '@/components/CopyButton';
import { formatInviteCode } from '@/lib/inviteCode';
import { useAuth } from '@/store/useAuth';
import { ProviderIcon } from '@/components/ProviderIcon';
import { accountLabel, displayEmail } from '@/auth/account';
import { BabyInfoCard } from '@/components/BabyInfoCard';
import { ThemeCard } from '@/components/ThemeCard';
import { NotificationSettingsCard } from '@/components/NotificationSettingsCard';
import { DEV_TOOLS_ENABLED, PAID_UPSELL_VISIBLE } from '@/config/features';
import { PremiumCard } from '@/components/PremiumCard';
import { PaywallModal } from '@/components/PaywallModal';
import { WeightStepper } from '@/components/WeightStepper';
import { Badge, Button, Card, H1, H2, IconButton, Screen, Soft } from '@/components/ui';
import { POLICY_URLS } from '@/constants';
import { CORE_WEIGHT_RULES, coreWeightValue } from '@/domain/coreWeights';
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL, SLOT_LABEL, TIME_SLOTS } from '@/domain/types';
import { resolveWeight, WEIGHT_STEP } from '@/domain/weights';
import { useAdStatus } from '@/store/useAdStatus';
import { formatAdStatus } from '@/utils/adStatus';
import { checkAndApplyUpdate, otaInfo } from '@/utils/ota';
import { getAppVersionLabel } from '@/utils/appVersion';
import { usePlan } from '@/store/selectors';
import { useApp } from '@/store/useApp';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';

const NAME_MAX = 12;

/** 인라인 이름 편집 행. 저장 시 trim, 1~12자. */
function EditableName({ value, onSave, testID, big }: { value: string; onSave: (v: string) => Promise<void> | void; testID: string; big?: boolean }) {
  const { colors, keyboardAppearance } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  const [err, setErr] = useState<string | null>(null);
  const save = async () => {
    Keyboard.dismiss();
    const v = text.trim();
    if (!v) return setErr('이름을 적어 주세요.');
    if (v.length > NAME_MAX) return setErr(`${NAME_MAX}자 이내로 적어 주세요.`);
    await onSave(v);
    setErr(null);
    setEditing(false);
  };
  if (!editing) {
    return (
      <Pressable testID={`${testID}-edit`} accessibilityRole="button" accessibilityLabel={`${value} 이름 수정`} onPress={() => { setText(value); setEditing(true); }} style={styles.nameRow}>
        <Text style={[styles.name, big && { fontSize: 18 }]} testID={`${testID}-text`}>{value}</Text>
        <Ionicons name="create-outline" size={16} color={colors.warmGray} />
      </Pressable>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.nameRow}>
        <TextInput testID={`${testID}-input`} value={text} onChangeText={setText} maxLength={NAME_MAX + 4} autoFocus keyboardAppearance={keyboardAppearance} style={styles.input} onSubmitEditing={save} returnKeyType="done" />
        <IconButton testID={`${testID}-save`} name="checkmark" label="저장" onPress={save} color={colors.onPrimary} bg={colors.primary} />
        <IconButton name="close" label="취소" onPress={() => { setEditing(false); setErr(null); }} />
      </View>
      {err ? <Text style={{ color: colors.coralDark, fontSize: 12 }}>{err}</Text> : null}
    </View>
  );
}

export default function SettingsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { space, members = [], weights = [], adjustWeight, adjustCoreWeight, updateSpaceName, updateMemberName, setPlan, addMember, resetDemo, repoKind } = useApp();
  const plan = usePlan();
  const { email, provider, userId, signOut, deleteAccount } = useAuth();
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2>(0);
  const [busy, setBusy] = useState(false);
  const [paywall, setPaywall] = useState(false);
  const [adDiag, setAdDiag] = useState(false);
  const { section } = useLocalSearchParams<{ section?: string }>();
  const [weightsOpen, setWeightsOpen] = useState(section === 'weights');
  const [detail, setDetail] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [otaMsg, setOtaMsg] = useState<string | null>(null);
  const [otaBusy, setOtaBusy] = useState(false);
  const ota = otaInfo();
  const adStatus = useAdStatus();
  if (!space) return <Screen><Soft>불러오는 중이에요…</Soft></Screen>;
  // 서버 발급 초대 코드(8자). 로컬 테스트 데이터에는 없어서 안내용 코드를 보여 준다.
  const rawCode = space.invite_code ?? `LOCAL${space.id.replace(/[^a-zA-Z0-9]/g, '').slice(-3).toUpperCase()}`;
  const code = formatInviteCode(rawCode);

  const doSignOut = async () => {
    await signOut();
    router.replace('/login');
  };
  const doDelete = async () => {
    setBusy(true);
    try {
      await deleteAccount();
      router.replace('/login');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : '탈퇴 처리 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.');
      setConfirmStep(0);
    } finally {
      setBusy(false);
    }
  };
  const addCaregiver = async () => {
    if (plan.tier === 'free') return setPaywall(true);
    const err = await addMember('돌봄 도우미', 'caregiver');
    setMsg(err ?? '돌봄 도우미를 가족 공간에 초대했어요.');
  };
  const checkUpdate = async () => {
    setOtaBusy(true);
    const r = await checkAndApplyUpdate();
    setOtaBusy(false);
    setOtaMsg(r === 'latest' ? '최신 버전이에요.' : r === 'error' ? '업데이트를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.' : r === 'reloading' ? '새 버전을 적용하는 중이에요…' : null);
  };
  const open = (url: string) => void Linking.openURL(url);

  return (
    <Screen banner>
      <H1>설정</H1>
      <Card>
        <H2>우리 가족</H2>
        <Soft>가족 이름과 부르는 호칭을 바꾸면 오늘·돌봄 흐름 화면에 바로 반영돼요.</Soft>
        <EditableName testID="space-name" big value={space.name} onSave={(v) => updateSpaceName(v)} />
        {members.map((m) => (
          <View key={m.id} style={styles.rowBetween}>
            <EditableName testID={`member-${m.user_id}`} value={m.display_name} onSave={(v) => updateMemberName(m.user_id, v)} />
            <Badge tone={m.role === 'parent' ? 'sage' : 'sand'} label={m.role === 'parent' ? '양육자' : '돌봄 도우미'} />
          </View>
        ))}
        <Soft>초대 코드를 상대방에게 알려 주면 같은 공간에서 함께 기록할 수 있어요.</Soft>
        <View style={styles.rowBetween}>
          <Text style={styles.code} testID="invite-code" selectable>{code}</Text>
          <CopyButton text={rawCode} testID="copy-invite" />
        </View>
        {plan.tier === 'paid' || PAID_UPSELL_VISIBLE ? <Button label="돌봄 도우미 추가" icon="person-add-outline" tone="ghost" onPress={addCaregiver} testID="add-caregiver" /> : null}
        {plan.tier === 'free' && PAID_UPSELL_VISIBLE ? <Soft>돌봄 도우미(조부모·베이비시터) 추가는 프리미엄에서 제공돼요.</Soft> : null}
        {msg ? <Soft>{msg}</Soft> : null}
      </Card>

      <BabyInfoCard />

      {PAID_UPSELL_VISIBLE || plan.tier === 'paid' ? <PremiumCard /> : null}

      <ThemeCard />

      <NotificationSettingsCard />

      <View style={styles.quietSection}>
        <Pressable testID="weights-toggle" accessibilityRole="button" accessibilityState={{ expanded: weightsOpen }} onPress={() => setWeightsOpen((o) => !o)} style={styles.rowBetween}>
          <Text style={styles.quietLabel}>함께 정한 가중치 (선택)</Text>
          <Ionicons name={weightsOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSoft} />
        </Pressable>
        {weightsOpen ? (
          <View style={{ gap: 12 }} testID="weights-body">
        <View style={{ gap: 4 }}>
          <Soft>힘든 돌봄에 마음을 더 얹는 약속이에요. 바꾸면 돌봄 흐름에 바로 반영돼요. (0.5 ~ 3.0, 0.1 단위)</Soft>
        </View>
        {CORE_WEIGHT_RULES.map((r) => {
          const v = coreWeightValue(weights, r.id);
          return (
            <View key={r.id} style={styles.coreCard} testID={`core-${r.id}`}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.coreTitle}>{r.title}</Text>
                <Text style={styles.coreRange}>{r.range} · 기본 ×{r.defaultWeight.toFixed(1)}</Text>
                <Soft>{r.hint}</Soft>
              </View>
              <WeightStepper testID={`core-${r.id}`} value={v} onDec={() => adjustCoreWeight(r.id, -WEIGHT_STEP)} onInc={() => adjustCoreWeight(r.id, WEIGHT_STEP)} />
            </View>
          );
        })}
        <View style={styles.quietDivider}>
          <Pressable testID="detail-weights-toggle" accessibilityRole="button" accessibilityState={{ expanded: detail }} onPress={() => setDetail((d) => !d)} style={styles.rowBetween}>
            <Text style={styles.quietLabel}>세부 카테고리별 가중치 직접 설정</Text>
            <Ionicons name={detail ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSoft} />
          </Pressable>
          {detail ? (
            <View style={{ gap: 8 }} testID="detail-weights">
              <Soft>카테고리와 시간대를 하나씩 정할 수 있어요. 정확히 맞는 값이 &quot;모든 시간대&quot; 값보다 먼저 적용돼요.</Soft>
              {CATEGORIES.map((cat) => (
                <View key={cat} style={styles.weightBox}>
                  <Text style={styles.name}>{CATEGORY_EMOJI[cat]} {CATEGORY_LABEL[cat]}</Text>
                  {TIME_SLOTS.map((slot) => {
                    const v = resolveWeight(weights, cat, slot);
                    return (
                      <View key={slot} style={styles.rowBetween}>
                        <Soft>{SLOT_LABEL[slot]}</Soft>
                        <WeightStepper testID={`weight-${cat}-${slot}`} value={v} onDec={() => adjustWeight(cat, slot, -WEIGHT_STEP)} onInc={() => adjustWeight(cat, slot, WEIGHT_STEP)} />
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          ) : null}
        </View>
          </View>
        ) : null}
      </View>

      {DEV_TOOLS_ENABLED ? (
        <Card warm>
          <View style={styles.rowBetween}>
            <H2>개발자 검증</H2>
            <View testID="plan-badge"><Badge tone={plan.tier === 'paid' ? 'solid' : 'sand'} label={plan.tier === 'paid' ? '유료 · 광고 없음' : '무료 · 광고 포함'} /></View>
          </View>
          <Soft>결제 연동 전, 플랜별 화면(광고·아카이브)을 확인하는 용도예요. 저장소: {repoKind === 'supabase' ? 'Supabase' : '로컬 데모 데이터'}</Soft>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} testID="plan-label">{plan.tier === 'paid' ? '유료 아카이브(광고 제거)' : '무료 플랜(광고 포함)'}</Text>
              <Soft>plan_tier={space.plan_tier} · ads_removed={String(space.ads_removed)}</Soft>
            </View>
            <Switch testID="plan-toggle" value={plan.tier === 'paid'} onValueChange={(v) => setPlan(v ? 'paid' : 'free')} trackColor={{ true: colors.primary, false: colors.border }} />
          </View>
          {repoKind === 'local-mock' ? <Button label="데모 데이터 초기화" tone="ghost" onPress={resetDemo} testID="reset-demo" /> : null}
        </Card>
      ) : null}

      <Card>
        <H2>약관 및 정책</H2>
        <Pressable onPress={() => open(POLICY_URLS.privacy)} testID="link-privacy" style={styles.linkRow}><Text style={styles.link}>개인정보처리방침</Text><Ionicons name="chevron-forward" size={16} color={colors.primary} /></Pressable>
        <Pressable onPress={() => open(POLICY_URLS.terms)} testID="link-terms" style={styles.linkRow}><Text style={styles.link}>이용약관</Text><Ionicons name="chevron-forward" size={16} color={colors.primary} /></Pressable>
        <Pressable onPress={() => open(POLICY_URLS.home)} style={styles.linkRow}><Text style={styles.link}>같이돌봄 소개</Text><Ionicons name="chevron-forward" size={16} color={colors.primary} /></Pressable>
        <Pressable onLongPress={() => setAdDiag(true)} delayLongPress={800} accessible={false} testID="app-version-press">
          <Soft testID="app-version">{getAppVersionLabel()}</Soft>
        </Pressable>
        <AdDiagModal visible={adDiag} onClose={() => setAdDiag(false)} />
        {ota ? (
          <>
            <Soft>채널 {ota.channel} · 런타임 {ota.runtime} · 업데이트 {ota.updateId}</Soft>
            <Soft>{formatAdStatus(adStatus, plan.showAds)}</Soft>
            <Button label={otaBusy ? '확인 중…' : '업데이트 확인'} tone="ghost" icon="refresh-outline" onPress={checkUpdate} disabled={otaBusy} testID="check-update" />
            {otaMsg ? <Soft>{otaMsg}</Soft> : null}
          </>
        ) : null}
      </Card>
      <Card>
        <H2>계정</H2>
          <>
            <View style={styles.accountRow} testID="account-info">
              <ProviderIcon kind={provider} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name} testID="account-label">{accountLabel(provider, members.find((m) => m.user_id === userId)?.display_name)}</Text>
                <Soft>{displayEmail(email, provider)}</Soft>
              </View>
            </View>
            <Button label="로그아웃" tone="ghost" icon="log-out-outline" onPress={doSignOut} testID="logout" />
            {confirmStep === 0 ? (
              <Button label="회원 탈퇴" tone="ghost" icon="trash-outline" onPress={() => setConfirmStep(1)} testID="delete-account" />
            ) : (
              <View style={styles.danger} testID="delete-confirm">
                <Text style={styles.name}>{confirmStep === 1 ? '정말 탈퇴할까요?' : '마지막으로 한 번 더 확인해요'}</Text>
                <Soft>
                  {confirmStep === 1
                    ? '탈퇴하면 계정과 내가 남긴 체크인 기록이 삭제돼요. 배우자가 없는 공간은 함께 삭제돼요.'
                    : provider === 'apple'
                      ? '이 작업은 되돌릴 수 없어요. 탈퇴하면 Apple 연결도 해제돼요. 아래 버튼을 누르면 Apple 확인 화면이 한 번 나와요.'
                      : '이 작업은 되돌릴 수 없어요. 계속하려면 아래 버튼을 눌러 주세요.'}
                </Soft>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}><Button label="취소" tone="ghost" onPress={() => setConfirmStep(0)} testID="delete-cancel" /></View>
                  <View style={{ flex: 1 }}>
                    <Button
                      label={confirmStep === 1 ? '계속' : busy ? '처리 중…' : '탈퇴하기'}
                      tone="danger"
                      disabled={busy}
                      onPress={() => (confirmStep === 1 ? setConfirmStep(2) : void doDelete())}
                      testID={confirmStep === 1 ? 'delete-next' : 'delete-final'}
                    />
                  </View>
                </View>
              </View>
            )}
          </>
      </Card>
      {PAID_UPSELL_VISIBLE ? <PaywallModal visible={paywall} feature="돌봄 도우미 추가" onClose={() => setPaywall(false)} onUpgrade={() => setPaywall(false)} /> : null}
    </Screen>
  );
}

const makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create({
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: touch.min },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, minHeight: touch.min },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: touch.min, flexShrink: 1 },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  input: { flex: 1, minWidth: 120, minHeight: touch.min, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, backgroundColor: colors.bg, color: colors.text, fontSize: 16 },
  code: { fontSize: 20, fontWeight: '800', letterSpacing: 2, color: colors.primary },
  coreCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border, ...shadow.card, flexWrap: 'wrap' },
  coreTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  coreRange: { fontSize: 12, fontWeight: '700', color: colors.primary },
  quietSection: { gap: 10, paddingHorizontal: 4, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  quietDivider: { gap: 8, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  quietLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.textSoft },
  weightBox: { backgroundColor: colors.bg, borderRadius: radius.md, padding: 12, gap: 6 },
  danger: { gap: 8, backgroundColor: colors.coralSoft, borderRadius: radius.md, padding: 12 },
  linkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: touch.min },
  link: { color: colors.primary, fontWeight: '700', fontSize: 15 },
});
