import React, { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput } from 'react-native';
import { router } from 'expo-router';
import { CopyButton } from '@/components/CopyButton';
import { Button, Card, H1, H2, Screen, Soft } from '@/components/ui';
import { createSpace, joinSpace } from '@/auth/authService';
import { mapAuthError } from '@/auth/errors';
import { formatInviteCode, isPlausibleInviteCode, normalizeInviteCode } from '@/lib/inviteCode';
import { getSupabase } from '@/lib/supabase';
import { useAuth } from '@/store/useAuth';
import { touch, useTheme, useThemedStyles, type Theme } from '@/theme';

type Mode = 'choose' | 'create' | 'join' | 'created';

export default function OnboardingScreen() {
  const { keyboardAppearance } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const onSpaceReady = useAuth((s) => s.onSpaceReady);
  const signOut = useAuth((s) => s.signOut);
  const [mode, setMode] = useState<Mode>('choose');
  const [spaceName, setSpaceName] = useState('우리 가족');
  const [myName, setMyName] = useState('');
  const [code, setCode] = useState('');
  const [issued, setIssued] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const joinNameRef = useRef<React.ComponentRef<typeof TextInput>>(null);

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
      if (!client) throw new Error('아직 서버가 연결되지 않았어요.');
      if (!myName.trim()) throw new Error('내 호칭을 적어 주세요. (예: 엄마, 아빠)');
      const space = await createSpace(client, spaceName, myName);
      setIssued(space.invite_code ?? '');
      setMode('created');
    });

  const join = () =>
    run(async () => {
      const client = getSupabase();
      if (!client) throw new Error('아직 서버가 연결되지 않았어요.');
      if (!isPlausibleInviteCode(code)) throw new Error('초대 코드를 다시 확인해 주세요. (영문 대문자·숫자 8자)');
      if (!myName.trim()) throw new Error('내 호칭을 적어 주세요. (예: 엄마, 아빠)');
      await joinSpace(client, code, myName);
      await onSpaceReady();
      router.replace('/');
    });

  const start = async () => {
    await onSpaceReady();
    router.replace('/');
  };

  return (
    <Screen>
      <H1>환영해요 👋</H1>
      {mode === 'choose' ? (
        <>
          <Soft>함께 돌볼 가족 공간이 아직 없어요. 새로 만들거나, 배우자가 보내 준 초대 코드로 합류해 주세요.</Soft>
          <Button label="우리 가족 공간 새로 만들기" icon="home-outline" onPress={() => setMode('create')} testID="onb-create" />
          <Button label="초대 코드로 배우자 공간 합류하기" icon="key-outline" tone="ghost" onPress={() => setMode('join')} testID="onb-join" />
          <Button label="로그아웃" tone="ghost" onPress={() => void signOut()} testID="onb-signout" />
        </>
      ) : null}

      {mode === 'create' ? (
        <Card>
          <H2>우리 가족 공간 만들기</H2>
          <Soft>공간 이름과, 이 공간에서 나를 부를 호칭을 정해 주세요. 나중에 설정에서 바꿀 수 있어요.</Soft>
          <TextInput testID="space-name-input" value={spaceName} onChangeText={setSpaceName} keyboardAppearance={keyboardAppearance} placeholder="공간 이름 (예: 우리 가족)" maxLength={20} returnKeyType="next" blurOnSubmit={false} onSubmitEditing={() => nameRef.current?.focus()} style={styles.input} />
          <TextInput ref={nameRef} keyboardAppearance={keyboardAppearance} testID="my-name-input" value={myName} onChangeText={setMyName} placeholder="내 호칭 (예: 엄마)" maxLength={12} returnKeyType="done" onSubmitEditing={() => void create()} style={styles.input} />
          <Button label={busy ? '만드는 중…' : '공간 만들기'} onPress={create} disabled={busy} testID="onb-create-submit" />
          <Button label="뒤로" tone="ghost" onPress={() => { setMode('choose'); setErr(null); }} />
        </Card>
      ) : null}

      {mode === 'join' ? (
        <Card>
          <H2>초대 코드로 합류하기</H2>
          <Soft>배우자의 설정 화면에 있는 초대 코드를 입력해 주세요. 대소문자·하이픈은 상관없어요.</Soft>
          <TextInput testID="join-code-input" value={code} onChangeText={(t) => setCode(formatInviteCode(normalizeInviteCode(t).slice(0, 8)))} keyboardAppearance={keyboardAppearance} placeholder="ABCD-EFGH" autoCapitalize="characters" autoCorrect={false} returnKeyType="next" blurOnSubmit={false} onSubmitEditing={() => joinNameRef.current?.focus()} style={[styles.input, styles.codeInput]} />
          <TextInput ref={joinNameRef} keyboardAppearance={keyboardAppearance} testID="join-name-input" value={myName} onChangeText={setMyName} placeholder="내 호칭 (예: 아빠)" maxLength={12} returnKeyType="done" onSubmitEditing={() => void join()} style={styles.input} />
          <Button label={busy ? '합류하는 중…' : '합류하기'} onPress={join} disabled={busy} testID="onb-join-submit" />
          <Button label="뒤로" tone="ghost" onPress={() => { setMode('choose'); setErr(null); }} />
        </Card>
      ) : null}

      {mode === 'created' ? (
        <Card warm>
          <H2>공간이 만들어졌어요 🎉</H2>
          <Soft>아래 초대 코드를 배우자에게 보내 주세요. 코드를 입력하면 같은 공간에서 함께 기록할 수 있어요.</Soft>
          <Text style={styles.code} testID="issued-code" selectable>{formatInviteCode(issued)}</Text>
          <CopyButton text={issued} testID="onb-copy" />
          <Button label="시작하기" onPress={start} testID="onb-start" />
        </Card>
      ) : null}

      {err ? <Text style={styles.err} testID="onb-error" accessibilityRole="alert">{err}</Text> : null}
    </Screen>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  input: { minHeight: touch.comfy, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, backgroundColor: colors.bg, color: colors.text, fontSize: 16 },
  codeInput: { fontSize: 20, fontWeight: '800', letterSpacing: 2, color: colors.primary },
  code: { fontSize: 30, fontWeight: '900', letterSpacing: 4, color: colors.primary, textAlign: 'center', paddingVertical: 8 },
  err: { color: colors.coralDark, fontSize: 13, fontWeight: '600' },
});
