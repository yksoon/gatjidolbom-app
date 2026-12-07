import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, H2, Soft } from '@/components/ui';
import { pushSupported } from '@/native/push';
import { permissionHint } from '@/lib/pushPrefs';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';
import { usePush } from '@/store/usePush';

/**
 * 공간을 만들거나 참여한 뒤(오늘 탭 진입 후) 한 번 보여 주는 알림 안내 카드.
 * 시스템 권한 팝업은 '알림 켜기'를 눌렀을 때만 뜬다. 광고·체크인 버튼과 무관한 화면 위쪽에 둔다.
 */
export function PushPromptCard() {
  const userId = useAuth((s) => s.userId);
  const repoKind = useApp((s) => s.repoKind);
  const { permission, dismissed, busy, enable, dismiss } = usePush();
  if (!pushSupported || repoKind !== 'supabase' || !userId) return null;
  if (permission !== 'undetermined' || dismissed) return null;
  return (
    <Card warm>
      <View testID="push-prompt" style={styles.box}>
        <H2>알림을 받아 볼까요?</H2>
        <Soft>{permissionHint('undetermined')}</Soft>
        <Soft>· 일정 시간에 맞춰 알려 드려요 (정시 또는 10분 전)</Soft>
        <Soft>· 상대방이 돌봄을 완료하면 알려 드려요 (내가 한 체크인은 제외)</Soft>
        <Soft>설정 탭에서 언제든 바꾸거나 끌 수 있어요.</Soft>
        <View style={styles.row}>
          <Button label="알림 켜기" icon="notifications-outline" onPress={() => void enable(userId)} disabled={busy} testID="push-enable" />
          <Button label="나중에" tone="ghost" onPress={() => void dismiss()} testID="push-dismiss" />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
