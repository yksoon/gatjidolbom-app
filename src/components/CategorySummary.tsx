import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, H2 } from './ui';
import { CATEGORIES, CATEGORY_EMOJI, CATEGORY_LABEL, type Category } from '@/domain/types';
import { useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

export interface CategoryCount { category: Category; done: number; total: number }

/** 카테고리별 일정 수(와 완료 수)를 막대로 보여주는 요약 카드. 분할(가로) 모드의 빈 왼쪽 칸을 채우는 용도. 순위·비교 표현 없음. */
export function CategorySummary({ title, rows, showDone, testID }: { title: string; rows: CategoryCount[]; showDone?: boolean; testID?: string }) {
  const styles = useThemedStyles(makeStyles);
  const shown = CATEGORIES.map((c) => rows.find((r) => r.category === c)).filter((r): r is CategoryCount => !!r && r.total > 0);
  return (
    <View testID={testID}><Card>
      <H2>{title}</H2>
      {shown.length === 0 ? <Text style={styles.empty}>{t('today.restDay')}</Text> : null}
      {shown.map((r) => (
        <View key={r.category} style={styles.item}>
          <View style={styles.head}>
            <Text style={styles.label}>{CATEGORY_EMOJI[r.category]} {CATEGORY_LABEL[r.category]}</Text>
            <Text style={styles.count}>{showDone ? `${r.done}/${r.total}` : t('common.countItems', { count: r.total })}</Text>
          </View>
          <View style={styles.track}><View style={[styles.fill, { width: `${showDone ? Math.round((r.done / r.total) * 100) : 100}%` }]} /></View>
        </View>
      ))}
    </Card></View>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  item: { gap: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 14, fontWeight: '700', color: colors.text },
  count: { fontSize: 13, fontWeight: '700', color: colors.textSoft },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.sand, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  empty: { fontSize: 14, color: colors.textSoft },
});
