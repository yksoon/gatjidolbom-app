import React, { useRef, useState } from 'react';
import { Image, Keyboard, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AuthButtons } from '@/components/AuthButtons';
import { Button, H1, Screen, Soft } from '@/components/ui';
import { signInByPlatform } from '@/auth/platformSignIn';
import { signInWithEmail, signUpWithEmail } from '@/auth/authService';
import { mapAuthError, readPreviewHost } from '@/auth/errors';
import { isTailscaleIpHost, namedAddressUrl } from '@/auth/hostHint';
import { loginBlockReason, msgServerOff, readAuthEnv, splitProvidersForAudience, isKoreanAudience, type ProviderId } from '@/auth/providers';
import { currentLocale, deviceRegion, t } from '@/i18n';
import { formatInviteCode } from '@/lib/inviteCode';
import { usePendingInvite } from '@/lib/pendingInvite';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { policyUrl } from '@/constants';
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
        {t('auth.useNamedAddress')}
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
  const pendingCode = usePendingInvite((s) => s.code);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<ProviderId | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const { primary, more } = splitProvidersForAudience(isKoreanAudience(currentLocale(), deviceRegion()));
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [intent, setIntent] = useState<'in' | 'up'>('in'); // 비밀번호 자동완성 구분용
  const pwRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const onProvider = async (id: ProviderId) => {
    const client = getSupabase();
    const reason = loginBlockReason(id, { serverConfigured: isSupabaseConfigured(), env: readAuthEnv() });
    if (reason || !client) return setNotice(reason ?? msgServerOff());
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
    if (!client) return setNotice(msgServerOff());
    if (!email.trim() || pw.length < 6) return setNotice(t('auth.needEmailPw'));
    setEmailBusy(true);
    setNotice(null);
    try {
      const r = mode === 'in' ? await signInWithEmail(client, email, pw) : await signUpWithEmail(client, email, pw);
      if (r === 'needsConfirm') setNotice(t('auth.checkMail'));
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
        <Image source={require('../../assets/images/icon.png')} style={styles.logo} accessibilityLabel={t('common.logoA11y')} testID="login-logo" />
        <H1>{t('auth.heroTitle')}</H1>
        <Soft style={{ textAlign: 'center' }}>{t('auth.heroDesc')}</Soft>
      </View>

      {pendingCode ? (
        <View style={styles.inviteChip} testID="login-invite-hint" accessibilityRole="text">
          <Ionicons name="key-outline" size={16} color={colors.primary} />
          <Text style={styles.inviteChipText}>{t('invite.loginHint', { code: formatInviteCode(pendingCode) })}</Text>
        </View>
      ) : null}

      <AuthButtons onPress={onProvider} busy={busy} providers={primary} testID="auth-primary" />
      {more.length > 0 ? (
        <>
          <Pressable testID="more-providers-toggle" accessibilityRole="button" accessibilityState={{ expanded: moreOpen }} onPress={() => setMoreOpen((v) => !v)} style={styles.toggle}>
            <Text style={styles.toggleText}>{t('auth.otherMethods', { names: more.map((p) => p.name).join('·') })}</Text>
            <Ionicons name={moreOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSoft} />
          </Pressable>
          {moreOpen ? <AuthButtons onPress={onProvider} busy={busy} providers={more} testID="auth-more" /> : null}
        </>
      ) : null}
      {notice ? (
        <View style={styles.notice} testID="login-notice" accessibilityRole="alert">
          <Ionicons name="information-circle-outline" size={18} color={colors.coralDark} />
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      {/* 이메일 로그인은 작은 링크로 두되 App Store 심사용 계정 로그인 경로로 유지한다 */}
      <Pressable testID="email-toggle" accessibilityRole="button" accessibilityState={{ expanded: emailOpen }} onPress={() => setEmailOpen((v) => !v)} style={styles.toggle}>
        <Text style={styles.toggleText}>{t('auth.emailContinue')}</Text>
        <Ionicons name={emailOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSoft} />
      </Pressable>
      {emailOpen ? (
        <View style={{ gap: 8 }}>
          <TextInput testID="email-input" value={email} onChangeText={setEmail} placeholder={t('auth.email')} autoCapitalize="none" autoCorrect={false} keyboardAppearance={keyboardAppearance} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" returnKeyType="next" blurOnSubmit={false} onSubmitEditing={() => pwRef.current?.focus()} style={styles.input} />
          <TextInput ref={pwRef} testID="password-input" value={pw} onChangeText={setPw} keyboardAppearance={keyboardAppearance} placeholder={t('auth.passwordHint')} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete={intent === 'up' ? 'new-password' : 'current-password'} textContentType={intent === 'up' ? 'newPassword' : 'password'} returnKeyType="done" onSubmitEditing={() => void onEmail('in')} style={styles.input} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Button label={t('auth.signIn')} onPress={() => onEmail('in')} disabled={emailBusy} testID="email-signin" /></View>
            <View style={{ flex: 1 }}><Button label={t('auth.signUp')} tone="ghost" onPress={() => onEmail('up')} disabled={emailBusy} testID="email-signup" /></View>
          </View>
        </View>
      ) : null}
      <Soft style={{ textAlign: 'center' }} testID="agree-note">
        {t('auth.agreeBefore')}
        <Text accessibilityRole="link" testID="link-terms" style={styles.legalLink} onPress={() => void Linking.openURL(policyUrl('terms'))}>{t('auth.termsLink')}</Text>
        {t('auth.agreeMid')}
        <Text accessibilityRole="link" testID="link-privacy" style={styles.legalLink} onPress={() => void Linking.openURL(policyUrl('privacy'))}>{t('auth.privacyLink')}</Text>
        {t('auth.agreeAfter')}
      </Soft>
    </Screen>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  hero: { alignItems: 'center', gap: 8, paddingTop: 16, paddingBottom: 12 },
  logo: { width: 64, height: 64, borderRadius: 16 },
  legalLink: { textDecorationLine: 'underline', color: colors.primary },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: colors.coralSoft, borderRadius: 12, padding: 12 },
  inviteChip: { flexDirection: 'row', gap: 8, alignItems: 'center', alignSelf: 'center', backgroundColor: colors.sageSoft, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, maxWidth: '100%' },
  inviteChipText: { flexShrink: 1, color: colors.text, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  noticeText: { flex: 1, color: colors.coralDark, fontSize: 13, fontWeight: '600' },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: touch.min },
  toggleText: { fontSize: 14, fontWeight: '600', color: colors.textSoft, textDecorationLine: 'underline' },
  input: { minHeight: touch.comfy, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, backgroundColor: colors.bg, color: colors.text, fontSize: 16 },
});
