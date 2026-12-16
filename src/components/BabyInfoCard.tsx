import React, { useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, H2, Soft } from './ui';
import { ConfirmDialog } from './ConfirmDialog';
import { DueConsentSheet } from './DueConsentSheet';
import { parseBirthInput } from '@/domain/babyDays';
import { isFutureDate, mapDueConsentError } from '@/domain/dueConsent';
import { dateKey } from '@/domain/kst';
import { useApp } from '@/store/useApp';
import { touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

const NAME_MAX = 20;

/** 숫자만 남겨 YYYY-MM-DD 로 자동 하이픈. */
export function formatBirthTyping(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 4) return d;
  if (d.length <= 6) return `${d.slice(0, 4)}-${d.slice(4)}`;
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
}

/** 설정 탭 '우리 아기' 카드: 이름(선택)·생년월일/출산 예정일. */
export function BabyInfoCard() {
  const { colors, keyboardAppearance } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const space = useApp((s) => s.space);
  const updateBaby = useApp((s) => s.updateBaby);
  const [name, setName] = useState(space?.baby_name ?? '');
  const [birth, setBirth] = useState(space?.baby_birth_date ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const grant = useApp((s) => s.grantDueConsent);
  const withdraw = useApp((s) => s.withdrawDueConsent);
  const [pending, setPending] = useState<{ name: string | null; birth: string } | null>(null);
  const [sheetErr, setSheetErr] = useState<string | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  // 배우자가 바꾼 값이 실시간으로 들어오면 입력창에도 반영 (렌더 중 이전 값 비교).
  const serverName = space?.baby_name ?? '';
  const serverBirth = space?.baby_birth_date ?? '';
  const [prevServer, setPrevServer] = useState({ name: serverName, birth: serverBirth });
  if (prevServer.name !== serverName || prevServer.birth !== serverBirth) {
    setPrevServer({ name: serverName, birth: serverBirth });
    setName(serverName);
    setBirth(serverBirth);
  }

  const run = async (n: string | null, b: string | null, done: string) => {
    setBusy(true);
    try {
      useApp.setState({ error: null });
      await updateBaby({ name: n, birthDate: b });
      const failed = useApp.getState().error;
      if (failed) {
        useApp.setState({ error: null });
        setErr(mapDueConsentError(failed)); // 서버 원문 대신 사용자 언어 문구
        return null;
      }
      setErr(null);
      setSaved(true);
      return done;
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    Keyboard.dismiss();
    setSaved(false);
    const r = parseBirthInput(birth);
    if (r.error) return setErr(r.error);
    const n = name.trim();
    if (n.length > NAME_MAX) return setErr(t('baby.nameTooLong', { max: NAME_MAX }));
    if (!r.value && n) return setErr(t('baby.needBirth'));
    if (r.value && isFutureDate(r.value, dateKey(new Date())) && !space?.due_consent_at) {
      setSheetErr(null);
      setPending({ name: n || null, birth: r.value }); // 미래 날짜(예정일)는 명시적 동의 후에만 저장
      return;
    }
    await run(n || null, r.value, t('common.save'));
  };
  const agree = async () => {
    if (!pending) return;
    setBusy(true);
    const e = await grant();
    setBusy(false);
    if (e) return setSheetErr(e);
    const p = pending;
    setPending(null);
    await run(p.name, p.birth, t('common.save')); // update 가 실패해도 동의 기록은 유지하고 오류만 보인다
  };
  const decline = async () => {
    const p = pending;
    setPending(null);
    setBirth(serverBirth); // 날짜 입력 취소, 이름만 저장
    if (p?.name !== (space?.baby_name ?? null)) await run(p?.name ?? null, space?.baby_birth_date ?? null, t('common.save'));
  };
  const doWithdraw = async () => {
    setConfirmWithdraw(false);
    setBusy(true);
    const e = await withdraw();
    setBusy(false);
    if (e) return setErr(e);
    setBirth('');
    setErr(null);
  };
  const clear = async () => {
    Keyboard.dismiss();
    setSaved(false);
    setName('');
    setBirth('');
    await run(null, null, t('common.delete'));
  };

  if (!space) return null;
  return (
    <Card>
      <H2>{t('baby.title')}</H2>
      <Soft>{t('baby.desc')}</Soft>
      <Soft testID="baby-health-note">{t('baby.healthNote')}</Soft>
      <View style={{ gap: 6 }}>
        <Text style={styles.label}>{t('baby.nameLabel')}</Text>
        <TextInput testID="baby-name-input" value={name} onChangeText={(v) => { setName(v); setSaved(false); }} maxLength={NAME_MAX + 4} placeholder={t('baby.namePlaceholder')} placeholderTextColor={colors.textSoft} keyboardAppearance={keyboardAppearance} style={styles.input} returnKeyType="next" />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={styles.label}>{t('baby.birthLabel')}</Text>
        <TextInput testID="baby-birth-input" value={birth} onChangeText={(v) => { setBirth(formatBirthTyping(v)); setSaved(false); setErr(null); }} keyboardType="number-pad" maxLength={10} placeholder="2025-03-14" placeholderTextColor={colors.textSoft} keyboardAppearance={keyboardAppearance} style={[styles.input, err ? { borderColor: colors.coral } : null]} accessibilityLabel={t('baby.birthA11y')} onSubmitEditing={save} returnKeyType="done" />
        {err ? <Text testID="baby-error" style={{ color: colors.coralDark, fontSize: 12 }}>{err}</Text> : null}
        {saved && !err ? <Text testID="baby-saved" style={{ color: colors.sageDark, fontSize: 12 }}>{t('baby.saved')}</Text> : null}
      </View>
      <View style={styles.actions}>
        <View style={{ flex: 1 }}><Button label={t('common.save')} onPress={save} disabled={busy} testID="baby-save" /></View>
        {space.baby_birth_date || space.baby_name ? <View style={{ flex: 1 }}><Button label={t('common.clear')} tone="ghost" onPress={clear} disabled={busy} testID="baby-clear" /></View> : null}
      </View>
      {space.due_consent_at && isFutureDate(space.baby_birth_date, dateKey(new Date())) ? (
        <Button label={t('dueConsent.withdraw')} tone="ghost" onPress={() => setConfirmWithdraw(true)} disabled={busy} testID="due-consent-withdraw" />
      ) : null}
      <DueConsentSheet visible={!!pending} mode="new" busy={busy} error={sheetErr} onAgree={() => void agree()} onDecline={() => void decline()} onClose={() => setPending(null)} />
      <ConfirmDialog visible={confirmWithdraw} title={t('dueConsent.withdraw')} message={t('dueConsent.withdrawConfirm')} confirmLabel={t('dueConsent.withdraw')} tone="destructive" onConfirm={() => void doWithdraw()} onCancel={() => setConfirmWithdraw(false)} />
    </Card>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  label: { fontSize: 13, fontWeight: '700', color: colors.text },
  input: { minHeight: touch.min, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, backgroundColor: colors.bg, color: colors.text, fontSize: 16 },
  actions: { flexDirection: 'row', gap: 8 },
});
