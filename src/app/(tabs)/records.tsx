import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, findNodeHandle, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MonthGrid, shiftMonthKey } from '@/components/MonthGrid';
import { RecordRow } from '@/components/RecordRow';
import { Button, Card, H1, Screen, Soft } from '@/components/ui';
import { useDayRecords } from '@/hooks/useDayRecords';
import { useLayoutMode } from '@/hooks/useLayoutMode';
import { addDaysKey } from '@/domain/kst';
import { formatDayWithDow } from '@/i18n/format';
import { usePlan } from '@/store/selectors';
import { monthOf, useApp } from '@/store/useApp';
import { useToday } from '@/store/useToday';
import { canViewDay, historyStartKey } from '@/utils/plan';
import { radius, touch, useTheme, useThemedStyles, type Theme } from '@/theme';
import { t } from '@/i18n';

/** 돌봄 기록 탭: 하루 단위 '완료한 일정' 목록(누가·언제·리액션). 사람별 수치·비율·순위 없음, 합계만. */
export default function RecordsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { ready, members = [], currentUserId, toggleReaction, pullRefresh, refreshing, markedMonths, ensureMonthMarks } = useApp();
  const { split } = useLayoutMode();
  const plan = usePlan();
  const todayKey = useToday((s) => s.todayKey);
  const [selected, setSelected] = useState(todayKey);
  const prevToday = useRef(todayKey);
  useEffect(() => {
    // 자정이 지나면, 사용자가 다른 날을 고르지 않은 경우에만 새 오늘로 옮긴다.
    const prev = prevToday.current;
    prevToday.current = todayKey;
    if (prev !== todayKey) setSelected((s) => (s === prev ? todayKey : s));
  }, [todayKey]);

  const dateRef = useRef<React.ComponentRef<typeof Text>>(null);
  const [calOpen, setCalOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(monthOf(todayKey));
  const calShown = split || calOpen;
  const entry = markedMonths?.[viewMonth];
  useEffect(() => {
    if (ready && calShown && entry === undefined) void ensureMonthMarks(viewMonth);
  }, [ready, calShown, viewMonth, entry, ensureMonthMarks]);
  const marked = useMemo(() => (entry instanceof Set ? entry : new Set<string>()), [entry]);

  const startKey = historyStartKey(plan, todayKey);
  const prevKey = addDaysKey(selected, -1);
  const nextKey = addDaysKey(selected, 1);
  const canPrev = canViewDay(plan, prevKey, todayKey);
  const canNext = canViewDay(plan, nextKey, todayKey);
  const isToday = selected === todayKey;
  const atStart = selected <= startKey;
  const { status, items, retry } = useDayRecords(selected);

  const goto = (k: string, fromCalendar = false) => {
    if (!canViewDay(plan, k, todayKey)) return;
    setSelected(k);
    setViewMonth(monthOf(k));
    if (fromCalendar) {
      setCalOpen(false);
      // 달력이 닫히면 포커스가 사라지므로 날짜 줄로 옮긴다(스크린리더).
      setTimeout(() => {
        const node = dateRef.current ? findNodeHandle(dateRef.current) : null;
        if (node) AccessibilityInfo.setAccessibilityFocus?.(node);
      }, 100);
    }
    AccessibilityInfo.announceForAccessibility?.(formatDayWithDow(k));
  };

  const dateBar = (
    <View style={styles.dateBar} testID="records-date-bar">
      <Pressable
        testID="records-prev"
        accessibilityRole="button"
        accessibilityLabel={canPrev ? t('records.prevDay') : t('records.prevDayDisabled', { n: plan.historyDays })}
        accessibilityState={{ disabled: !canPrev }}
        disabled={!canPrev}
        onPress={() => goto(prevKey)}
        style={[styles.arrow, !canPrev && styles.arrowOff]}
      >
        <Ionicons name="chevron-back" size={22} color={canPrev ? colors.primary : colors.warmGray} />
      </Pressable>
      {split ? (
        <Text style={[styles.dateText, { flex: 1 }]} testID="records-date" accessibilityLiveRegion="polite" accessibilityRole="header">{formatDayWithDow(selected)}</Text>
      ) : (
        <Pressable
          testID="records-date-toggle"
          accessibilityRole="button"
          accessibilityLabel={`${formatDayWithDow(selected)}, ${t('records.calendarToggle')}`}
          accessibilityState={{ expanded: calOpen }}
          onPress={() => { setViewMonth(monthOf(selected)); setCalOpen((v) => !v); }}
          style={styles.dateToggle}
        >
          <Text ref={dateRef} style={styles.dateText} testID="records-date" accessibilityLiveRegion="polite">{formatDayWithDow(selected)}</Text>
          <Ionicons name={calOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
        </Pressable>
      )}
      <Pressable
        testID="records-next"
        accessibilityRole="button"
        accessibilityLabel={canNext ? t('records.nextDay') : t('records.nextDayDisabled')}
        accessibilityState={{ disabled: !canNext }}
        disabled={!canNext}
        onPress={() => goto(nextKey)}
        style={[styles.arrow, !canNext && styles.arrowOff]}
      >
        <Ionicons name="chevron-forward" size={22} color={canNext ? colors.primary : colors.warmGray} />
      </Pressable>
    </View>
  );

  const monthCal = calShown ? (
    <MonthGrid
      selected={selected}
      month={viewMonth}
      todayKey={todayKey}
      marked={marked}
      isDisabled={(k) => !canViewDay(plan, k, todayKey)}
      onSelect={(k) => goto(k, true)}
      onMonth={(d) => setViewMonth(monthOf(shiftMonthKey(`${viewMonth}-01`, d)))}
      canPrev={viewMonth > monthOf(startKey)}
      canNext={viewMonth < monthOf(todayKey)}
      disabledReasons
    />
  ) : null;

  const head = (
    <>
      <H1>{t('records.title')}</H1>
      {dateBar}
      {monthCal}
      {!isToday ? (
        <Pressable testID="records-to-today" accessibilityRole="button" onPress={() => goto(todayKey)} style={styles.todayBtn}>
          <Ionicons name="today-outline" size={16} color={colors.primary} />
          <Text style={styles.todayText}>{t('records.toToday')}</Text>
        </Pressable>
      ) : null}
      {status === 'ready' && items.length > 0 ? (
        <Text style={styles.summary} testID="records-summary">{t(isToday ? 'records.summaryToday' : 'records.summaryDay', { count: items.length })}</Text>
      ) : null}
    </>
  );

  if (!ready) return <Screen onRefresh={pullRefresh} refreshing={refreshing}><Soft>{t('records.loading')}</Soft></Screen>;

  return (
    <Screen banner onRefresh={pullRefresh} refreshing={refreshing} aside={head}>
      {status === 'loading' ? (
        <View testID="records-skeleton" accessibilityLabel={t('records.loading')} style={{ gap: 10 }}>
          {[0, 1, 2].map((i) => <View key={i} style={styles.skeleton} />)}
        </View>
      ) : null}
      {status === 'offline' ? (
        <Card><Soft testID="records-offline">{t('records.offline')}</Soft><Button label={t('records.retry')} tone="ghost" onPress={retry} testID="records-retry" /></Card>
      ) : null}
      {status === 'error' ? (
        <Card><Soft testID="records-error">{t('records.error')}</Soft><Button label={t('records.retry')} tone="ghost" onPress={retry} testID="records-retry" /></Card>
      ) : null}
      {status === 'ready' && items.length === 0 ? (
        <Card><Soft testID="records-empty">{t(isToday ? 'records.emptyToday' : 'records.emptyDay')}</Soft></Card>
      ) : null}
      {status === 'ready' ? items.map((it) => (
        <RecordRow key={it.log.id} log={it.log} title={it.title} members={members} currentUserId={currentUserId ?? ''} onReact={(id, r) => void toggleReaction(id, r)} />
      )) : null}
      {atStart && plan.tier === 'free' ? <Soft testID="records-limit">{t('records.limit', { n: plan.historyDays })}</Soft> : null}
    </Screen>
  );
}

const makeStyles = ({ colors }: Theme) => StyleSheet.create({
  dateBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  arrow: { width: touch.min, height: touch.min, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  arrowOff: { opacity: 0.45 },
  dateToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: touch.min },
  dateText: { textAlign: 'center', fontSize: 17, fontWeight: '800', color: colors.text },
  todayBtn: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: touch.min, paddingHorizontal: 4 },
  todayText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  summary: { fontSize: 15, fontWeight: '700', color: colors.sageDark },
  skeleton: { height: 92, borderRadius: radius.md, backgroundColor: colors.sand, opacity: 0.6 },
});
