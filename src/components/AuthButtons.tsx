import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PROVIDERS, type ProviderId, type ProviderInfo } from '@/auth/providers';
import { t } from '@/i18n';
import { ProviderMark, providerBrandFor } from '@/components/ProviderIcon';
import { useTheme } from '@/theme';

/** 브랜드 가이드 준수 소셜 로그인 버튼 4종 (높이 48px). */
export function AuthButtons({ onPress, busy, providers = PROVIDERS, testID }: { onPress: (id: ProviderId) => void; busy?: ProviderId | null; providers?: ProviderInfo[]; testID?: string }) {
  const theme = useTheme();
  return (
    <View style={{ gap: 10 }} testID={testID}>
      {providers.map((q) => {
        const p = { ...q, ...providerBrandFor(q.id, theme) };
        return (
        <Pressable
          key={p.id}
          testID={`login-${p.id}`}
          accessibilityRole="button"
          accessibilityLabel={p.label}
          disabled={!!busy}
          onPress={() => onPress(p.id)}
          style={({ pressed }) => [styles.btn, { backgroundColor: p.bg, borderColor: p.border ?? p.bg, opacity: pressed || (busy && busy !== p.id) ? 0.75 : 1 }]}
        >
          <View style={styles.mark}><ProviderMark kind={p.id} size={p.id === 'google' ? 18 : 20} color={p.fg} /></View>
          <Text style={[styles.label, { color: p.fg }]}>{busy === p.id ? t('auth.connecting') : p.label}</Text>
          <View style={styles.mark} />
        </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: 48, height: 48, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 },
  mark: { width: 28, alignItems: 'center' },
  label: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700' },
});
