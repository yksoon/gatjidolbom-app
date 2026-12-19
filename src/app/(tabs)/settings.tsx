import React, { useState } from 'react';
import { Keyboard, Linking, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { AdDiagModal } from '@/components/AdDiagModal';
import { CopyButton } from '@/components/CopyButton';
import { formatInviteCode } from '@/lib/inviteCode';
import { useAdConsent } from '@/store/useAdConsent';
import { useAuth } from '@/store/useAuth';
import { ProviderIcon } from '@/components/ProviderIcon';
import { accountLabel, displayEmail } from '@/auth/account';
import { BabyInfoCard } from '@/components/BabyInfoCard';
import { SpaceTimeZoneCard } from '@/components/SpaceTimeZoneCard';
import { ThemeCard } from '@/components/ThemeCard';
import { LanguageCard } from '@/components/LanguageCard';
import { NotificationSettingsCard } from '@/components/NotificationSettingsCard';
import { DEV_TOOLS_ENABLED, PAID_UPSELL_VISIBLE } from '@/config/features';
import { PremiumCard } from '@/components/PremiumCard';
import { PaywallModal } from '@/components/PaywallModal';
import { WeightStepper } from '@/components/WeightStepper';
import { Badge, Button, Card, H1, H2, IconButton, Screen, Soft } from '@/components/ui';
import { ShareButton } from '@/components/ShareButton';
import { POLICY_URLS, policyUrl } from '@/constants';
import { CORE_WEIGHT_RULES, coreWeightValue } from '@/domain/coreWeights';
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL, SLOT_LABEL, TIME_SLOTS } from '@/domain/types';
import { resolveWeight, WEIGHT_STEP } from '@/domain/weights';
import { logAppDiagnostics } from '@/lib/diagnostics';
import { checkAndApplyUpdate, otaInfo } from '@/utils/ota';
import { getAppVersionLabel } from '@/utils/appVersion';
import { usePlan } from '@/store/selectors';
import { useApp } from '@/store/useApp';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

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
    if (!v) return setErr(t('settings.errName'));
    if (v.length > NAME_MAX) return setErr(t('settings.errNameLen', { max: NAME_MAX }));
    await onSave(v);
    setErr(null);
    setEditing(false);
  };
  if (!editing) {
    return (
      <Pressable testID={`${testID}-edit`} accessibilityRole="button" accessibilityLabel={t('settings.editNameA11y', { name: value })} onPress={() => { setText(value); setEditing(true); }} style={styles.nameRow}>
        <Text style={[styles.name, big && { fontSize: 18 }]} testID={`${testID}-text`}>{value}</Text>
        <Ionicons name="create-outline" size={16} color={colors.warmGray} />
      </Pressable>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.nameRow}>
        <TextInput testID={`${testID}-input`} value={text} onChangeText={setText} maxLength={NAME_MAX + 4} autoFocus keyboardAppearance={keyboardAppearance} style={styles.input} onSubmitEditing={save} returnKeyType="done" />
        <IconButton testID={`${testID}-save`} name="checkmark" label={t('common.save')} onPress={save} color={colors.onPrimary} bg={colors.primary} />
        <IconButton name="close" label={t('common.cancel')} onPress={() => { setEditing(false); setErr(null); }} />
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
  const adPrivacyRequired = useAdConsent((c) => c.privacyOptionsRequired);
  const { section } = useLocalSearchParams<{ section?: string }>();
  const [weightsOpen, setWeightsOpen] = useState(section === 'weights');
  const [detail, setDetail] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [otaMsg, setOtaMsg] = useState<string | null>(null);
  const [otaBusy, setOtaBusy] = useState(false);
  const ota = otaInfo();
  if (!space) return <Screen><Soft>{t('common.loading')}</Soft></Screen>;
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
      setMsg(e instanceof Error ? e.message : t('settings.deleteFailed'));
      setConfirmStep(0);
    } finally {
      setBusy(false);
    }
  };
  const addCaregiver = async () => {
    if (plan.tier === 'free') return setPaywall(true);
    const err = await addMember(t('settings.caregiver'), 'caregiver');
    setMsg(err ?? t('settings.caregiverInvited'));
  };
  const checkUpdate = async () => {
    setOtaBusy(true);
    const r = await checkAndApplyUpdate();
    setOtaBusy(false);
    logAppDiagnostics();
    setOtaMsg(r === 'latest' ? t('settings.upToDate') : r === 'error' ? t('settings.updateFailed') : r === 'reloading' ? t('settings.updating') : null);
  };
  const open = (url: string) => void Linking.openURL(url);

  return (
    <Screen banner aside={<>
      <H1>{t('settings.title')}</H1>
      <Card>
        <H2>{t('settings.family')}</H2>
        <Soft>{t('settings.familyDesc')}</Soft>
        <EditableName testID="space-name" big value={space.name} onSave={(v) => updateSpaceName(v)} />
        {members.map((m) => (
          <View key={m.id} style={styles.rowBetween}>
            <EditableName testID={`member-${m.user_id}`} value={m.display_name} onSave={(v) => updateMemberName(m.user_id, v)} />
            <Badge tone={m.role === 'parent' ? 'sage' : 'sand'} label={m.role === 'parent' ? t('settings.parent') : t('settings.caregiver')} />
          </View>
        ))}
        <Soft>{t('settings.inviteDesc')}</Soft>
        <View style={styles.rowBetween}>
          <Text style={styles.code} testID="invite-code" selectable>{code}</Text>
        </View>
        <View style={styles.rowBetween}>
          <CopyButton text={rawCode} testID="copy-invite" />
          <ShareButton rawCode={rawCode} testID="share-invite" />
        </View>
        {plan.tier === 'paid' || PAID_UPSELL_VISIBLE ? <Button label={t('settings.addCaregiver')} icon="person-add-outline" tone="ghost" onPress={addCaregiver} testID="add-caregiver" /> : null}
        {plan.tier === 'free' && PAID_UPSELL_VISIBLE ? <Soft>{t('settings.caregiverPremium')}</Soft> : null}
        {msg ? <Soft>{msg}</Soft> : null}
      </Card>

      <BabyInfoCard />
      <SpaceTimeZoneCard />

    </>}>
      {PAID_UPSELL_VISIBLE || plan.tier === 'paid' ? <PremiumCard /> : null}

      <ThemeCard />
      <LanguageCard />

      <NotificationSettingsCard />

      <View style={styles.quietSection}>
        <Pressable testID="weights-toggle" accessibilityRole="button" accessibilityState={{ expanded: weightsOpen }} onPress={() => setWeightsOpen((o) => !o)} style={styles.rowBetween}>
          <Text style={styles.quietLabel}>{t('settings.weightsTitle')}</Text>
          <Ionicons name={weightsOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSoft} />
        </Pressable>
        {weightsOpen ? (
          <View style={{ gap: 12 }} testID="weights-body">
        <View style={{ gap: 4 }}>
          <Soft>{t('settings.weightsDesc')}</Soft>
        </View>
        {CORE_WEIGHT_RULES.map((r) => {
          const v = coreWeightValue(weights, r.id);
          return (
            <View key={r.id} style={styles.coreCard} testID={`core-${r.id}`}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.coreTitle}>{r.title}</Text>
                <Text style={styles.coreRange}>{t('settings.coreRange', { range: r.range, weight: r.defaultWeight.toFixed(1) })}</Text>
                <Soft>{r.hint}</Soft>
              </View>
              <WeightStepper testID={`core-${r.id}`} value={v} onDec={() => adjustCoreWeight(r.id, -WEIGHT_STEP)} onInc={() => adjustCoreWeight(r.id, WEIGHT_STEP)} />
            </View>
          );
        })}
        <View style={styles.quietDivider}>
          <Pressable testID="detail-weights-toggle" accessibilityRole="button" accessibilityState={{ expanded: detail }} onPress={() => setDetail((d) => !d)} style={styles.rowBetween}>
            <Text style={styles.quietLabel}>{t('settings.detailWeights')}</Text>
            <Ionicons name={detail ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSoft} />
          </Pressable>
          {detail ? (
            <View style={{ gap: 8 }} testID="detail-weights">
              <Soft>{t('settings.detailWeightsDesc')}</Soft>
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
            <H2>{t('settings.devTitle')}</H2>
            <View testID="plan-badge"><Badge tone={plan.tier === 'paid' ? 'solid' : 'sand'} label={plan.tier === 'paid' ? t('settings.planPaidShort') : t('settings.planFreeShort')} /></View>
          </View>
          <Soft>{t('settings.devDesc', { repo: repoKind === 'supabase' ? 'Supabase' : t('settings.localDemo') })}</Soft>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} testID="plan-label">{plan.tier === 'paid' ? t('settings.planPaid') : t('settings.planFree')}</Text>
              <Soft>plan_tier={space.plan_tier} · ads_removed={String(space.ads_removed)}</Soft>
            </View>
            <Switch testID="plan-toggle" value={plan.tier === 'paid'} onValueChange={(v) => setPlan(v ? 'paid' : 'free')} trackColor={{ true: colors.primary, false: colors.border }} />
          </View>
          {repoKind === 'local-mock' ? <Button label={t('settings.resetDemo')} tone="ghost" onPress={resetDemo} testID="reset-demo" /> : null}
        </Card>
      ) : null}

      <Card>
        <H2>{t('settings.policies')}</H2>
        <Pressable onPress={() => open(policyUrl('privacy'))} testID="link-privacy" style={styles.linkRow}><Text style={styles.link}>{t('settings.privacy')}</Text><Ionicons name="chevron-forward" size={16} color={colors.primary} /></Pressable>
        <Pressable onPress={() => open(policyUrl('terms'))} testID="link-terms" style={styles.linkRow}><Text style={styles.link}>{t('settings.terms')}</Text><Ionicons name="chevron-forward" size={16} color={colors.primary} /></Pressable>
        {adPrivacyRequired ? (
          <Pressable onPress={() => void useAdConsent.getState().openPrivacyOptions()} testID="ad-privacy-options" accessibilityRole="button" accessibilityHint={t('settings.adPrivacyDesc')} style={styles.linkRow}><Text style={styles.link}>{t('settings.adPrivacy')}</Text><Ionicons name="chevron-forward" size={16} color={colors.primary} /></Pressable>
        ) : null}
        <Pressable onPress={() => open(POLICY_URLS.home)} style={styles.linkRow}><Text style={styles.link}>{t('settings.about', { name: t('common.appName') })}</Text><Ionicons name="chevron-forward" size={16} color={colors.primary} /></Pressable>
        <Pressable onLongPress={() => setAdDiag(true)} delayLongPress={800} accessible={false} testID="app-version-press">
          <Soft testID="app-version">{getAppVersionLabel()}</Soft>
        </Pressable>
        <AdDiagModal visible={adDiag} onClose={() => setAdDiag(false)} />
        {ota ? (
          <>
            <Button label={otaBusy ? t('settings.checking') : t('settings.checkUpdate')} tone="ghost" icon="refresh-outline" onPress={checkUpdate} disabled={otaBusy} testID="check-update" />
            {otaMsg ? <Soft>{otaMsg}</Soft> : null}
          </>
        ) : null}
      </Card>
      <Card>
        <H2>{t('settings.account')}</H2>
          <>
            <View style={styles.accountRow} testID="account-info">
              <ProviderIcon kind={provider} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name} testID="account-label">{accountLabel(provider, members.find((m) => m.user_id === userId)?.display_name)}</Text>
                <Soft>{displayEmail(email, provider)}</Soft>
              </View>
            </View>
            <Button label={t('settings.logout')} tone="ghost" icon="log-out-outline" onPress={doSignOut} testID="logout" />
            {confirmStep === 0 ? (
              <Button label={t('settings.deleteAccount')} tone="ghost" icon="trash-outline" onPress={() => setConfirmStep(1)} testID="delete-account" />
            ) : (
              <View style={styles.danger} testID="delete-confirm">
                <Text style={styles.name}>{confirmStep === 1 ? t('settings.deleteAsk1') : t('settings.deleteAsk2')}</Text>
                <Soft>
                  {confirmStep === 1
                    ? t('settings.deleteBody1')
                    : provider === 'apple'
                      ? t('settings.deleteBodyApple')
                      : t('settings.deleteBody2')}
                </Soft>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}><Button label={t('common.cancel')} tone="ghost" onPress={() => setConfirmStep(0)} testID="delete-cancel" /></View>
                  <View style={{ flex: 1 }}>
                    <Button
                      label={confirmStep === 1 ? t('settings.continue') : busy ? t('premium.processing') : t('settings.deleteGo')}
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
      {PAID_UPSELL_VISIBLE ? <PaywallModal visible={paywall} feature={t('settings.addCaregiver')} onClose={() => setPaywall(false)} onUpgrade={() => setPaywall(false)} /> : null}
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
  linkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: touch.min, paddingVertical: 4 },
  link: { color: colors.primary, fontWeight: '700', fontSize: 15, flexShrink: 1 },
});
