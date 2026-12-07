import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PROVIDERS, type ProviderId, type ProviderInfo } from '@/auth/providers';

function Mark({ p }: { p: ProviderInfo }) {
  if (p.id === 'apple') return <Ionicons name="logo-apple" size={20} color={p.fg} />;
  if (p.id === 'google') return <Ionicons name="logo-google" size={18} color="#4285F4" />;
  if (p.id === 'kakao') return <Ionicons name="chatbubble" size={18} color={p.fg} />;
  return <Text style={{ color: p.fg, fontSize: 18, fontWeight: '900' }}>N</Text>;
}

/** 브랜드 가이드 준수 소셜 로그인 버튼 4종 (높이 48px). */
export function AuthButtons({ onPress, busy }: { onPress: (id: ProviderId) => void; busy?: ProviderId | null }) {
  return (
    <View style={{ gap: 10 }}>
      {PROVIDERS.map((p) => (
        <Pressable
          key={p.id}
          testID={`login-${p.id}`}
          accessibilityRole="button"
          accessibilityLabel={p.label}
          disabled={!!busy}
          onPress={() => onPress(p.id)}
          style={({ pressed }) => [styles.btn, { backgroundColor: p.bg, borderColor: p.border ?? p.bg, opacity: pressed || (busy && busy !== p.id) ? 0.75 : 1 }]}
        >
          <View style={styles.mark}><Mark p={p} /></View>
          <Text style={[styles.label, { color: p.fg }]}>{busy === p.id ? '연결 중…' : p.label}</Text>
          <View style={styles.mark} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: 48, height: 48, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 },
  mark: { width: 28, alignItems: 'center' },
  label: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700' },
});
