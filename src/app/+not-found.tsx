import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, H1, Screen, Soft } from '@/components/ui';
import { useAuth } from '@/store/useAuth';
import { t } from '@/i18n';

/** 알 수 없는 경로가 와도 기본 영문 화면 대신 앱 톤의 안내를 보여 준다. */
export default function NotFound() {
  const status = useAuth((s) => s.status);
  const signedIn = status === 'authed';
  return (
    <Screen>
      <View style={{ gap: 12, paddingTop: 48 }}>
        <H1>{t('errors.notFoundTitle')}</H1>
        <Soft>{t('errors.notFoundDesc')}</Soft>
        <Button label={signedIn ? t('errors.toHome') : t('auth.toLogin')} onPress={() => router.replace(signedIn ? '/' : '/login')} testID="notfound-home" />
      </View>
    </Screen>
  );
}
