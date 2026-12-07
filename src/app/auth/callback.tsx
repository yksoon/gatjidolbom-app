import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { Button, Screen, Soft, H1 } from '@/components/ui';
import { consumeAuthUrl } from '@/auth/authService';
import { mapAuthError } from '@/auth/errors';
import { MSG_SERVER_OFF } from '@/auth/providers';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/store/useAuth';

/**
 * 로그인 복귀 화면. pkce 면 ?code 교환, implicit/네이버면 #access_token 해시로 세션을 만든 뒤
 * 공간이 있으면 / 없으면 /onboarding 으로 이동한다. 웹에서는 expo-router 가 해시를 라우트 파라미터로 주지 않으므로 location.href 를 직접 읽는다.
 */
export default function AuthCallback() {
  const nativeUrl = Linking.useURL();
  const done = useRef(false);
  const [asyncError, setError] = useState<string | null>(null);
  const error = asyncError ?? (isSupabaseConfigured() ? null : MSG_SERVER_OFF);

  useEffect(() => {
    if (done.current) return;
    const isWeb = Platform.OS === 'web';
    if (!isWeb && nativeUrl === null) return; // 네이티브: 딥링크 URL 이 들어올 때까지 대기 (없으면 아래 타이머에서 처리)
    done.current = true;
    const client = getSupabase();
    if (!client) return;
    (async () => {
      try {
        const url = isWeb ? (globalThis as { location: Location }).location.href : nativeUrl;
        // 이미 세션이 있으면(네이티브 openAuthSession 이 먼저 처리했거나 implicit 해시를 SDK 가 파싱) 코드를 다시 교환하지 않는다.
        const existing = await client.auth.getSession();
        if (!existing.data.session) await consumeAuthUrl(client, url);
        await useAuth.getState().refreshFromSession();
        const { status, hasSpace } = useAuth.getState();
        if (status !== 'authed') return setError('로그인을 확인하지 못했어요. 다시 시도해 주세요.');
        router.replace(hasSpace ? '/' : '/onboarding');
      } catch (e) {
        setError(mapAuthError(e instanceof Error ? e.message : String(e)));
      }
    })();
  }, [nativeUrl]);

  // 네이티브에서 딥링크 URL 없이 열린 경우(이미 openAuthSession 이 처리함) 세션만 확인
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const t = setTimeout(async () => {
      if (done.current) return;
      done.current = true;
      await useAuth.getState().refreshFromSession();
      const { status, hasSpace } = useAuth.getState();
      router.replace(status === 'authed' ? (hasSpace ? '/' : '/onboarding') : '/login');
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  return (
    <Screen>
      <View style={{ gap: 12, paddingTop: 48 }}>
        <H1>{error ? '로그인에 실패했어요' : '로그인 중이에요…'}</H1>
        <View testID="callback-message"><Soft>{error ?? '잠시만 기다려 주세요.'}</Soft></View>
        {error ? <Button label="로그인 화면으로" onPress={() => router.replace('/login')} testID="callback-back" /> : null}
      </View>
    </Screen>
  );
}
