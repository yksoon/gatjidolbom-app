import React, { useState } from 'react';
import { Text } from 'react-native';
import { Button, Card, H2, Soft } from './ui';
import { deviceTimeZone, isValidTimeZone } from '@/domain/kst';
import { useApp } from '@/store/useApp';
import { t } from '@/i18n';

/** 공간을 만든 사람(가장 먼저 합류한 구성원). 데모(local-mock)는 항상 소유자. */
export function isSpaceOwner(members: { user_id: string; joined_at: string }[] | undefined, userId: string | undefined, repoKind: string): boolean {
  if (repoKind !== 'supabase') return true;
  if (!members?.length || !userId) return false;
  const first = [...members].sort((a, b) => a.joined_at.localeCompare(b.joined_at) || a.user_id.localeCompare(b.user_id))[0];
  return first.user_id === userId;
}

/** 설정 탭 '공간 시간대': 현재 값 표시, 소유자만 '이 기기 시간대로 맞추기'. */
export function SpaceTimeZoneCard() {
  const space = useApp((s) => s.space);
  const members = useApp((s) => s.members);
  const userId = useApp((s) => s.currentUserId);
  const repoKind = useApp((s) => s.repoKind);
  const update = useApp((s) => s.updateSpaceTimeZone);
  const [busy, setBusy] = useState(false);
  if (!space) return null;
  const zone = space.time_zone || 'Asia/Seoul';
  const device = deviceTimeZone();
  const owner = isSpaceOwner(members, userId, repoKind);
  const canMatch = owner && isValidTimeZone(device) && device !== zone;
  return (
    <Card>
      <H2>{t('settings.spaceTimeZone')}</H2>
      <Text testID="space-timezone" style={{ fontSize: 15, fontWeight: '700' }} accessibilityLabel={t('settings.spaceTimeZoneA11y', { zone })}>{zone}</Text>
      <Soft>{t('settings.spaceTimeZoneDesc')}</Soft>
      {canMatch ? (
        <Button
          label={t('settings.matchDeviceZone', { zone: device })}
          tone="ghost"
          disabled={busy}
          testID="space-timezone-match"
          onPress={async () => { setBusy(true); try { await update(device); } finally { setBusy(false); } }}
        />
      ) : null}
      {!owner ? <Soft>{t('settings.spaceTimeZoneOwnerOnly')}</Soft> : null}
    </Card>
  );
}
