import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge, Soft } from './ui';
import { SplitBar } from './Bars';
import type { BucketShare } from '@/domain/contribution';
import type { SpaceMember } from '@/domain/types';
import { radius, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** 구간(시간대/카테고리) 1개: 양육자별 분담 스택 바 + 건수. 점수·순위 없이 분담만 보여 준다. */
export function BucketCard({ title, bucket, members, badge, testID }: { title: string; bucket: BucketShare<string>; members: SpaceMember[]; badge?: string; testID?: string }) {
  const styles = useThemedStyles(makeStyles);
  const nameOf = (id: string) => members.find((m) => m.user_id === id)?.display_name ?? '';
  const none = bucket.byMember.every((m) => m.count === 0);
  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.head}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {badge ? <Badge tone="coral" label={badge} /> : null}
      </View>
      <Text style={styles.share}>{t('contribution.shareOfAll', { percent: bucket.percent })}</Text>
      <SplitBar parts={bucket.byMember.map((m) => ({ id: m.userId, percent: m.percent }))} height={12} />
      {none ? <Soft>{t('contribution.noRecords')}</Soft> : (
        <View style={{ gap: 2 }}>
          {bucket.byMember.map((m) => <Soft key={m.userId}>{nameOf(m.userId)} {m.percent}% · {t('common.countItems', { count: m.count })}</Soft>)}
        </View>
      )}
    </View>
  );
}

const makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create({
  card: { flexGrow: 1, flexBasis: '47%', backgroundColor: colors.card, borderRadius: radius.md, padding: 12, gap: 6, borderWidth: 1, borderColor: colors.border, ...shadow.card },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' },
  title: { fontSize: 14, fontWeight: '800', color: colors.text },
  share: { fontSize: 12, color: colors.textSoft, fontWeight: '600' },
});
