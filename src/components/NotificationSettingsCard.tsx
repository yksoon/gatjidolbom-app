import React from 'react';
import { Platform, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, Card, Chip, H2, Soft } from '@/components/ui';
import { openSystemSettings, pushSupported } from '@/native/push';
import { LEAD_OPTIONS, canReceive, permissionHint } from '@/lib/pushPrefs';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';
import { useBadgePref } from '@/store/useBadgePref';
import { usePush } from '@/store/usePush';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** 설정 탭: 사용자별 알림 설정. 일정 알림과 완료 알림을 따로 켜고 끈다. */
export function NotificationSettingsCard() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const userId = useAuth((s) => s.userId);
  const repoKind = useApp((s) => s.repoKind);
  const { permission, token, prefs, busy, enable, updatePrefs } = usePush();
  const badgeEnabled = useBadgePref((s) => s.enabled);
  if (repoKind !== 'supabase' || !userId) return null;
  const uid = userId;
  const hint = permissionHint(permission === 'unknown' ? 'undetermined' : permission);
  const receiving = canReceive(permission === 'unknown' ? 'undetermined' : permission, !!token);
  return (
    <Card>
      <H2>{t('settings.notifTitle')}</H2>
      {!pushSupported ? <Soft>{permissionHint('unsupported')}</Soft> : null}
      {pushSupported && permission === 'undetermined' ? (
        <>
          <Soft>{hint}</Soft>
          <Button label={t('push.enable')} icon="notifications-outline" onPress={() => void enable(uid)} disabled={busy} testID="settings-push-enable" />
        </>
      ) : null}
      {pushSupported && permission === 'denied' ? (
        <>
          <Soft>{hint}</Soft>
          <Button label={t('push.openSettings')} icon="settings-outline" tone="ghost" onPress={() => void openSystemSettings()} testID="push-open-settings" />
        </>
      ) : null}
      {pushSupported && receiving ? <Soft>{t('push.receiving')}</Soft> : null}

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>{t('push.scheduleTitle')}</Text>
          <Soft>{t('push.scheduleDesc')}</Soft>
        </View>
        <Switch testID="pref-schedule" value={prefs.schedule_enabled} onValueChange={(v) => void updatePrefs(uid, { schedule_enabled: v })} trackColor={{ true: colors.primary, false: colors.border }} />
      </View>
      {prefs.schedule_enabled ? (
        <View style={styles.chips} testID="pref-lead">
          {LEAD_OPTIONS.map((o) => (
            <Chip key={o.value} label={o.label} selected={prefs.schedule_lead_minutes === o.value} onPress={() => void updatePrefs(uid, { schedule_lead_minutes: o.value })} testID={`pref-lead-${o.value}`} />
          ))}
        </View>
      ) : null}
      {Platform.OS === 'ios' && pushSupported && prefs.schedule_enabled ? (
        <Soft>{t('push.longPressHint')}</Soft>
      ) : null}

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>{t('push.doneTitle')}</Text>
          <Soft>{t('push.doneDesc')}</Soft>
        </View>
        <Switch testID="pref-checkin" value={prefs.checkin_enabled} onValueChange={(v) => void updatePrefs(uid, { checkin_enabled: v })} trackColor={{ true: colors.primary, false: colors.border }} />
      </View>

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>{t(Platform.OS === 'ios' ? 'push.badgeTitle' : 'push.badgeTitleTab')}</Text>
          <Soft>{t(Platform.OS === 'ios' ? 'push.badgeDesc' : 'push.badgeDescTab')}</Soft>
        </View>
        <Switch testID="pref-badge" accessibilityLabel={t(Platform.OS === 'ios' ? 'push.badgeTitle' : 'push.badgeTitleTab')} value={badgeEnabled} onValueChange={(v) => void useBadgePref.getState().setEnabled(v)} trackColor={{ true: colors.primary, false: colors.border }} />
      </View>
    </Card>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  chips: { flexDirection: 'row', gap: 8 },
  label: { fontSize: 15, fontWeight: '700', color: colors.text },
});
