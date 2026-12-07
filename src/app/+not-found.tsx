import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, H1, Screen, Soft } from '@/components/ui';
import { useAuth } from '@/store/useAuth';

/** 알 수 없는 경로가 와도 기본 영문 화면 대신 앱 톤의 안내를 보여 준다. */
export default function NotFound() {
  const status = useAuth((s) => s.status);
  const signedIn = status === 'authed' || status === 'demo';
  return (
    <Screen>
      <View style={{ gap: 12, paddingTop: 48 }}>
        <H1>페이지를 찾을 수 없어요</H1>
        <Soft>주소가 바뀌었거나 더 이상 없는 화면이에요.</Soft>
        <Button label={signedIn ? '홈으로' : '로그인 화면으로'} onPress={() => router.replace(signedIn ? '/' : '/login')} testID="notfound-home" />
      </View>
    </Screen>
  );
}
