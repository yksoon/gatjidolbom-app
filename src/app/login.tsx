import React, { useRef, useState } from 'react';
import { Image, Keyboard, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AuthButtons } from '@/components/AuthButtons';
import { Button, H1, Screen, Soft } from '@/components/ui';
import { signInByPlatform } from '@/auth/platformSignIn';
import { signInWithEmail, signUpWithEmail } from '@/auth/authService';
import { mapAuthError, readPreviewHost } from '@/auth/errors';
import { isTailscaleIpHost, namedAddressUrl } from '@/auth/hostHint';
import { loginBlockReason, MSG_SERVER_OFF, readAuthEnv, type ProviderId } from '@/auth/providers';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/store/useAuth';
import { touch, useTheme, useThemedStyles, type Theme } from '@/theme';

function IpHostBanner() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !isTailscaleIpHost(window.location.hostname)) return null;
  const url = namedAddressUrl(readPreviewHost(), window.location.pathname, window.location.search);
  return (
    <View style={styles.notice} testID="ip-host-banner">
      <Ionicons name="alert-circle-outline" size={18} color={colors.coralDark} />
      <Text style={styles.noticeText}>
        로그인은 이름 주소에서 해 주세요.
        {url ? (
          <Text accessibilityRole="link" style={{ textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(url)}>{` ${url}`}</Text>
        ) : null}
      </Text>
    </View>
  );
}

export default function LoginScreen() {
  const { colors, keyboardAppearance } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const refresh = useAuth((s) => s.refreshFromSession);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<ProviderId | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [intent, setIntent] = useState<'in' | 'up'>('in'); // 비밀번호 자동완성 구분용
  const pwRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const onProvider = async (id: ProviderId) => {
    const client = getSupabase();
    const reason = loginBlockReason(id, { serverConfigured: isSupabaseConfigured(), env: readAuthEnv() });
    if (reason || !client) return setNotice(reason ?? MSG_SERVER_OFF);
    setNotice(null);
    setBusy(id);
    try {
      const done = await signInByPlatform(client, id, Platform.OS); // 웹은 페이지가 이동한다
      if (done) await refresh();
    } catch (e) {
      setNotice(mapAuthError(e instanceof Error ? e : String(e)));
    } finally {
      setBusy(null);
    }
  };

  const onEmail = async (mode: 'in' | 'up') => {
    Keyboard.dismiss();
    setIntent(mode);
    const client = getSupabase();
    if (!client) return setNotice(MSG_SERVER_OFF);
    if (!email.trim() || pw.length < 6) return setNotice('이메일과 6자 이상의 비밀번호를 적어 주세요.');
    setEmailBusy(true);
    setNotice(null);
    try {
      const r = mode === 'in' ? await signInWithEmail(client, email, pw) : await signUpWithEmail(client, email, pw);
      if (r === 'needsConfirm') setNotice('메일함의 확인 링크를 눌러 주세요. 확인이 끝나면 이 화면에서 로그인할 수 있어요.');
      else await refresh();
    } catch (e) {
      setNotice(mapAuthError(e instanceof Error ? e : String(e)));
    } finally {
      setEmailBusy(false);
    }
  };

  return (
    <Screen>
      <IpHostBanner />
      <View style={styles.hero}>
        <Image source={require('../../assets/images/icon.png')} style={styles.logo} accessibilityLabel="같이돌봄 로고" testID="login-logo" />
        <H1>우리 가족의 돌봄을 함께 기록해요</H1>
        <Soft style={{ textAlign: 'center' }}>누가 챙겼는지 한 번의 탭으로 남기고, 서로의 수고에 고마움을 전해요.</Soft>
      </View>

      <AuthButtons onPress={onProvider} busy={busy} />
      {notice ? (
        <View style={styles.notice} testID="login-notice" accessibilityRole="alert">
          <Ionicons name="information-circle-outline" size={18} color={colors.coralDark} />
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      {/* 이메일 로그인은 작은 링크로 두되 App Store 심사용 계정 로그인 경로로 유지한다 */}
      <Pressable testID="email-toggle" accessibilityRole="button" accessibilityState={{ expanded: emailOpen }} onPress={() => setEmailOpen((v) => !v)} style={styles.toggle}>
        <Text style={styles.toggleText}>이메일로 계속하기</Text>
        <Ionicons name={emailOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSoft} />
      </Pressable>
      {emailOpen ? (
        <View style={{ gap: 8 }}>
          <TextInput testID="email-input" value={email} onChangeText={setEmail} placeholder="이메일" autoCapitalize="none" autoCorrect={false} keyboardAppearance={keyboardAppearance} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" returnKeyType="next" blurOnSubmit={false} onSubmitEditing={() => pwRef.current?.focus()} style={styles.input} />
          <TextInput ref={pwRef} testID="password-input" value={pw} onChangeText={setPw} keyboardAppearance={keyboardAppearance} placeholder="비밀번호 (6자 이상)" secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete={intent === 'up' ? 'new-password' : 'current-password'} textContentType={intent === 'up' ? 'newPassword' : 'password'} returnKeyType="done" onSubmitEditing={() => void onEmail('in')} style={styles.input} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Button label="로그인" onPress={() => onEmail('in')} disabled={emailBusy} testID="email-signin" /></View>
            <View style={{ flex: 1 }}><Button label="가입하기" tone="ghost" onPress={() => onEmail('up')} disabled={emailBusy} testID="email-signup" /></View>
          </View>
        </View>
      ) : null}
      <Soft style={{ textAlign: 'center' }}>계속하면 이용약관과 개인정보처리방침에 동의한 것으로 봐요.</Soft>
    </Screen>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  hero: { alignItems: 'center', gap: 8, paddingTop: 16, paddingBottom: 12 },
  logo: { width: 64, height: 64, borderRadius: 16 },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: colors.coralSoft, borderRadius: 12, padding: 12 },
  noticeText: { flex: 1, color: colors.coralDark, fontSize: 13, fontWeight: '600' },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: touch.min },
  toggleText: { fontSize: 14, fontWeight: '600', color: colors.textSoft, textDecorationLine: 'underline' },
  input: { minHeight: touch.comfy, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, backgroundColor: colors.bg, color: colors.text, fontSize: 16 },
});
