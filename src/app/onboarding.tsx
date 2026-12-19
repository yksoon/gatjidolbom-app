import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { CopyButton } from '@/components/CopyButton';
import { Button, Card, H1, H2, Screen, Soft } from '@/components/ui';
import { createSpace, joinSpace } from '@/auth/authService';
import { mapAuthError } from '@/auth/errors';
import { formatInviteCode, isPlausibleInviteCode, normalizeInviteCode } from '@/lib/inviteCode';
import { usePendingInvite } from '@/lib/pendingInvite';
import { getSupabase } from '@/lib/supabase';
import { deviceTimeZone } from '@/domain/kst';
import { useAuth } from '@/store/useAuth';
import { touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

type Mode = 'choose' | 'create' | 'join' | 'created';

export default function OnboardingScreen() {
  const { colors, keyboardAppearance } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const onSpaceReady = useAuth((s) => s.onSpaceReady);
  const signOut = useAuth((s) => s.signOut);
  const [mode, setMode] = useState<Mode>('choose');
  const [spaceName, setSpaceName] = useState(t('onboarding.defaultSpace'));
  const [myName, setMyName] = useState('');
  const [code, setCode] = useState('');
  const [issued, setIssued] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const joinNameRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const pending = usePendingInvite((s) => s.code);
  const [prefilled, setPrefilled] = useState(false);

  // 초대 링크로 받은 코드가 있으면 '코드로 참여' 화면에 미리 채운다(자동 합류는 하지 않는다)
  const [seenPending, setSeenPending] = useState<string | null>(null);
  if (pending && pending !== seenPending) {
    setSeenPending(pending);
    setCode(formatInviteCode(pending));
    setMode((m) => (m === 'created' ? m : 'join'));
    setPrefilled(true);
  }
  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => joinNameRef.current?.focus(), 300);
    return () => clearTimeout(id);
  }, [pending]);

  const run = async (fn: () => Promise<void>) => {
    Keyboard.dismiss();
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(mapAuthError(e instanceof Error ? e : String(e)));
    } finally {
      setBusy(false);
    }
  };

  const create = () =>
    run(async () => {
      const client = getSupabase();
      if (!client) throw new Error(t('auth.serverOffShort'));
      if (!myName.trim()) throw new Error(t('onboarding.needName'));
      const space = await createSpace(client, spaceName, myName, deviceTimeZone());
      setIssued(space.invite_code ?? '');
      setMode('created');
    });

  const join = () =>
    run(async () => {
      const client = getSupabase();
      if (!client) throw new Error(t('auth.serverOffShort'));
      if (!isPlausibleInviteCode(code)) throw new Error(t('onboarding.badCode'));
      if (!myName.trim()) throw new Error(t('onboarding.needName'));
      try {
        await joinSpace(client, code, myName);
      } finally {
        usePendingInvite.getState().clear(); // 성공·실패(만료/없는 코드) 모두 한 번 쓰면 버린다
      }
      await onSpaceReady();
      router.replace('/');
    });

  const start = async () => {
    await onSpaceReady();
    router.replace('/');
  };

  return (
    <Screen>
      <H1>{t('onboarding.welcome')}</H1>
      {mode === 'choose' ? (
        <>
          <Soft>{t('onboarding.noSpace')}</Soft>
          <Button label={t('onboarding.createNew')} icon="home-outline" onPress={() => { usePendingInvite.getState().clear(); setPrefilled(false); setMode('create'); }} testID="onb-create" />
          <Button label={t('onboarding.joinWithCode')} icon="key-outline" tone="ghost" onPress={() => setMode('join')} testID="onb-join" />
          <Button label={t('settings.logout')} tone="ghost" onPress={() => void signOut()} testID="onb-signout" />
        </>
      ) : null}

      {mode === 'create' ? (
        <Card>
          <H2>{t('onboarding.createTitle')}</H2>
          <Soft>{t('onboarding.createDesc')}</Soft>
          <TextInput testID="space-name-input" value={spaceName} onChangeText={setSpaceName} keyboardAppearance={keyboardAppearance} placeholder={t('onboarding.spaceNamePlaceholder')} maxLength={20} returnKeyType="next" blurOnSubmit={false} onSubmitEditing={() => nameRef.current?.focus()} style={styles.input} />
          <TextInput ref={nameRef} keyboardAppearance={keyboardAppearance} testID="my-name-input" value={myName} onChangeText={setMyName} placeholder={t('onboarding.myNamePlaceholderMom')} maxLength={12} returnKeyType="done" onSubmitEditing={() => void create()} style={styles.input} />
          <Button label={busy ? t('onboarding.creating') : t('onboarding.create')} onPress={create} disabled={busy} testID="onb-create-submit" />
          <Button label={t('common.back')} tone="ghost" onPress={() => { setMode('choose'); setErr(null); }} />
        </Card>
      ) : null}

      {mode === 'join' ? (
        <Card>
          <H2>{t('onboarding.joinTitle')}</H2>
          <Soft>{t('onboarding.joinDesc')}</Soft>
          <TextInput testID="join-code-input" value={code} onChangeText={(t) => setCode(formatInviteCode(normalizeInviteCode(t).slice(0, 8)))} keyboardAppearance={keyboardAppearance} placeholder="ABCD-EFGH" autoCapitalize="characters" autoCorrect={false} returnKeyType="next" blurOnSubmit={false} onSubmitEditing={() => joinNameRef.current?.focus()} style={[styles.input, styles.codeInput]} />
          {prefilled ? (
            <View style={styles.hintRow} testID="join-prefilled-hint" accessibilityLiveRegion="polite">
              <Ionicons name="key-outline" size={14} color={colors.textSoft} />
              <Soft style={styles.hintText}>{t('invite.prefilledHint')}</Soft>
            </View>
          ) : null}
          <TextInput ref={joinNameRef} keyboardAppearance={keyboardAppearance} testID="join-name-input" value={myName} onChangeText={setMyName} placeholder={t('onboarding.myNamePlaceholderDad')} maxLength={12} returnKeyType="done" onSubmitEditing={() => void join()} style={styles.input} />
          <Button label={busy ? t('onboarding.joining') : t('onboarding.join')} onPress={join} disabled={busy} testID="onb-join-submit" />
          <Button label={t('common.back')} tone="ghost" onPress={() => { setMode('choose'); setErr(null); }} />
        </Card>
      ) : null}

      {mode === 'created' ? (
        <Card warm>
          <H2>{t('onboarding.createdTitle')}</H2>
          <Soft>{t('onboarding.createdDesc')}</Soft>
          <Text style={styles.code} testID="issued-code" selectable>{formatInviteCode(issued)}</Text>
          <CopyButton text={issued} testID="onb-copy" />
          <Button label={t('onboarding.start')} onPress={start} testID="onb-start" />
        </Card>
      ) : null}

      {err ? <Text style={styles.err} testID="onb-error" accessibilityRole="alert">{err}</Text> : null}
    </Screen>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  input: { minHeight: touch.comfy, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, backgroundColor: colors.bg, color: colors.text, fontSize: 16 },
  codeInput: { fontSize: 20, fontWeight: '800', letterSpacing: 2, color: colors.primary },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hintText: { flex: 1, fontSize: 12 },
  code: { fontSize: 30, fontWeight: '900', letterSpacing: 4, color: colors.primary, textAlign: 'center', paddingVertical: 8 },
  err: { color: colors.coralDark, fontSize: 13, fontWeight: '600' },
});
