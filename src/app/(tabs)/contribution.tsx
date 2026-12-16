import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BalanceGauge, SplitBar } from '@/components/Bars';
import { BucketCard } from '@/components/BucketCard';
import { PAID_UPSELL_VISIBLE } from '@/config/features';
import { PaywallModal } from '@/components/PaywallModal';
import { Badge, Card, Chip, H1, H2, Screen, Soft } from '@/components/ui';
import { bannerCopy } from '@/constants';
import { computeContribution } from '@/domain/contribution';
import { coreWeightValue } from '@/domain/coreWeights';
import { buildInsight } from '@/domain/insight';
import { monthlySummaries, weeklyTrend } from '@/domain/report';
import { CATEGORY_EMOJI, CATEGORY_LABEL, REACTIONS, REACTION_EMOJI, REACTION_LABEL, SLOT_LABEL, type Reaction } from '@/domain/types';
import { usePlan } from '@/store/selectors';
import { useApp } from '@/store/useApp';
import { useLayoutMode } from '@/hooks/useLayoutMode';
import { useToday } from '@/store/useToday';
import { archivedLogs, FREE_HISTORY_DAYS, visibleLogs } from '@/utils/plan';
import { radius, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

type Period = 'recent' | 'archive';
type Locked = null | 'archive' | 'trend' | 'report';

export default function ContributionScreen() {
  const styles = useThemedStyles(makeStyles);
  const { ready, members = [], weights = [], logs = [], pullRefresh, refreshing } = useApp();
  const todayKey = useToday((s) => s.todayKey);
  const plan = usePlan();
  const { split } = useLayoutMode();
  const [period, setPeriod] = useState<Period>('recent');
  const [locked, setLocked] = useState<Locked>(null);
  const [panel, setPanel] = useState<null | 'trend' | 'report'>(null);
  const now = useMemo(() => new Date(), [todayKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const recent = useMemo(() => visibleLogs(logs, { ...plan, historyDays: FREE_HISTORY_DAYS }, now), [logs, plan, now]);
  const archive = useMemo(() => (plan.archiveEnabled ? archivedLogs(logs, now) : []), [logs, plan, now]);
  const target = period === 'recent' || !plan.archiveEnabled ? recent : archive;
  // 기본: "현재 합의 기준" 재계산 -> 설정에서 가중치를 바꾸면 즉시 반영
  const c = useMemo(() => computeContribution(target, members, weights, 'current'), [target, members, weights]);
  const insight = useMemo(() => {
    // 이번 주(최근 7일) 기록이 충분하면 이번 주 기준, 아니면 선택한 기간 전체 기준
    const week = target.filter((l) => now.getTime() - new Date(l.checked_at).getTime() <= 7 * 86400000);
    return week.length >= 5 && period === 'recent'
      ? buildInsight(computeContribution(week, members, weights, 'current'), t('insight.thisWeek'))
      : buildInsight(c, period === 'recent' ? t('insight.recentMonth') : t('insight.thisPeriod'));
  }, [target, members, weights, c, now, period]);

  const reactionCounts = useMemo(() => {
    const m: Record<Reaction, number> = { thanks: 0, heart: 0, night_hug: 0 };
    target.forEach((l) => l.reaction && (m[l.reaction] += 1));
    return m;
  }, [target]);

  const gate = (feature: Exclude<Locked, null>, action: () => void) => (plan.archiveEnabled ? action() : setLocked(feature));
  const nightWeight = coreWeightValue(weights, 'night');
  // 결제가 없는 출시 빌드: 무료 플랜에는 유료 잠금 UI 를 보이지 않는다.
  const showPaidUi = plan.archiveEnabled || PAID_UPSELL_VISIBLE;

  // 분할(가로)에서는 왼쪽 칸이 비지 않도록 카테고리별 분담을 왼쪽으로 옮긴다. 단일 열 순서는 그대로.
  const categorySection = (
    <>
      <H2>{t('contribution.byCategory')}</H2>
      <View style={styles.grid}>
        {c.byCategory.map((b) => (
          <BucketCard key={b.key} testID={`cat-${b.key}`} title={`${CATEGORY_EMOJI[b.key]} ${CATEGORY_LABEL[b.key]}`} bucket={b} members={members} />
        ))}
      </View>
    </>
  );

  if (!ready) return <Screen onRefresh={pullRefresh} refreshing={refreshing}><Soft>{t('contribution.loading')}</Soft></Screen>;

  return (
    <Screen banner onRefresh={pullRefresh} refreshing={refreshing} aside={<>
      <H1>{t('contribution.title')}</H1>
      <View style={styles.hero} testID="contribution-banner">
        <Text style={styles.heroCopy}>{bannerCopy()}</Text>
        <BalanceGauge parts={c.members.map((m) => ({ id: m.userId, name: m.name, percent: m.percent }))} empty={c.count === 0} />
        <Pressable testID="weights-link" accessibilityRole="link" onPress={() => router.push({ pathname: '/settings', params: { section: 'weights' } })} style={styles.linkRow}>
          <Soft>{t('contribution.heroLine', { count: c.count })}</Soft>
        </Pressable>
        <View testID="insight-badge"><Badge tone="sage" icon="sparkles" label={insight} /></View>
      </View>

      <View style={styles.row}>
        <Chip label={t('contribution.recentDays', { n: FREE_HISTORY_DAYS })} selected={period === 'recent'} onPress={() => setPeriod('recent')} testID="period-recent" />
        {showPaidUi ? <Chip icon={plan.archiveEnabled ? undefined : 'lock-closed'} label={t('premium.feature_archive')} selected={period === 'archive' && plan.archiveEnabled} onPress={() => gate('archive', () => setPeriod('archive'))} testID="period-archive" /> : null}
      </View>
      {split ? categorySection : null}
    </>}>
      <H2>{t('contribution.bySlot')}</H2>
      <View style={styles.grid}>
        {c.bySlot.map((b) => (
          <BucketCard key={b.key} testID={`slot-${b.key}`} title={SLOT_LABEL[b.key]} bucket={b} members={members} badge={b.key === 'night' && nightWeight !== 1 ? `×${nightWeight.toFixed(1)}` : undefined} />
        ))}
      </View>

      {c.togetherCount > 0 ? (
        <Card>
          <H2>{t('contribution.together')}</H2>
          <View testID="together-summary" style={{ gap: 6 }}>
            <Soft>{t('contribution.togetherDesc', { count: c.togetherCount })}</Soft>
            <View style={styles.row}>
              {c.members.filter((m) => m.togetherCount > 0).map((m) => (
                <Badge key={m.userId} tone="sage" label={t('contribution.togetherMember', { name: m.name, count: m.togetherCount })} />
              ))}
            </View>
          </View>
        </Card>
      ) : null}

      {split ? null : categorySection}

      <Card>
        <H2>{t('contribution.reactions')}</H2>
        <View style={styles.row}>
          {REACTIONS.map((r) => <Badge key={r} tone="sage" label={`${REACTION_EMOJI[r]} ${REACTION_LABEL[r]} ${reactionCounts[r]}`} />)}
        </View>
      </Card>

      {showPaidUi ? <Card>
        <H2>{t('contribution.deeper')}</H2>
        <View style={styles.row}>
          <Chip icon={plan.archiveEnabled ? 'trending-up' : 'lock-closed'} label={t('premium.feature_trend')} onPress={() => gate('trend', () => setPanel(panel === 'trend' ? null : 'trend'))} testID="open-trend" />
          <Chip icon={plan.archiveEnabled ? 'document-text' : 'lock-closed'} label={t('premium.feature_report')} onPress={() => gate('report', () => setPanel(panel === 'report' ? null : 'report'))} testID="open-report" />
        </View>
        {plan.archiveEnabled && panel === 'trend' ? (
          <View style={{ gap: 8 }} testID="trend-panel">
            {weeklyTrend(logs, members, weights, now).map((w) => (
              <View key={w.label} style={{ gap: 2 }}>
                <View style={styles.rowBetween}><Text style={styles.label}>{w.label}</Text><Soft>{t('common.countItems', { count: w.count })}</Soft></View>
                <SplitBar parts={w.split.map((s) => ({ id: s.userId, percent: s.percent }))} height={10} />
              </View>
            ))}
          </View>
        ) : null}
        {plan.archiveEnabled && panel === 'report' ? (
          <View style={{ gap: 10 }} testID="report-panel">
            <Soft>{t('contribution.reportPreview')}</Soft>
            {monthlySummaries(logs, members, weights).map((m) => (
              <View key={m.month} style={styles.report}><Text style={styles.label}>{m.month}</Text><Soft>{m.text}</Soft></View>
            ))}
          </View>
        ) : null}
      </Card> : null}

      {showPaidUi ? <PaywallModal visible={!!locked} feature={locked ? t(`premium.feature_${locked}`) : ''} onClose={() => setLocked(null)} onUpgrade={PAID_UPSELL_VISIBLE ? () => { setLocked(null); router.push('/settings'); } : undefined} /> : null}
    </Screen>
  );
}

const makeStyles = ({ colors, shadow }: Theme) => StyleSheet.create({
  hero: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 12, borderWidth: 1, borderColor: colors.border, ...shadow.hero },
  heroCopy: { color: colors.sageDark, fontSize: 13, fontWeight: '700', lineHeight: 19 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontWeight: '700', color: colors.text, fontSize: 14 },
  linkRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, opacity: 0.85 },
  link: { color: colors.coralDark, fontWeight: '700' },
  report: { backgroundColor: colors.bg, borderRadius: radius.md, padding: 12, gap: 4 },
});
