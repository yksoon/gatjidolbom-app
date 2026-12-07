import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Badge, Card, Chip, H1, H2, Screen, Soft } from '@/components/ui';
import { CheckinCard } from '@/components/CheckinCard';
import { LogTimeline } from '@/components/LogTimeline';
import { completionRate, itemsForDate, logsForItemOnDate } from '@/domain/schedule';
import { dateKey } from '@/domain/kst';
import { usePlan } from '@/store/selectors';
import { useApp } from '@/store/useApp';
import { visibleLogs } from '@/utils/plan';

/** 오늘 탭: 광고를 절대 두지 않는다 (원탭 체크인 동선 보호). */
export default function TodayScreen() {
  const { ready, space, members = [], schedule = [], logs = [], currentUserId, checkIn, toggleReaction, switchUser, error } = useApp();
  const plan = usePlan();
  const key = dateKey(new Date());
  const items = useMemo(() => itemsForDate(schedule, key), [schedule, key]);
  const rate = completionRate(schedule, logs, key);
  const recent = useMemo(
    () => [...visibleLogs(logs, plan)].sort((a, b) => b.checked_at.localeCompare(a.checked_at)).slice(0, 8),
    [logs, plan],
  );

  if (!ready || !space) return <Screen><Soft>우리 가족 공간을 불러오고 있어요…</Soft></Screen>;
  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <H1>{space.name}</H1>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Badge label={`오늘 ${rate.done}/${rate.total} 완료 · ${rate.percent}%`} />
          <Soft>{rate.total === 0 ? '오늘은 쉬어가는 날이에요' : rate.percent === 100 ? '오늘 돌봄을 모두 함께 해냈어요 🎉' : '천천히, 같이 해요'}</Soft>
        </View>
      </View>
      <Card warm>
        <Soft>지금 돌봄 중인 사람</Soft>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {members.map((m) => (
            <Chip key={m.user_id} testID={`switch-${m.user_id}`} label={m.display_name} selected={m.user_id === currentUserId} onPress={() => switchUser(m.user_id)} />
          ))}
        </View>
      </Card>
      {error ? <Soft style={{ color: '#D8604C' }}>{error}</Soft> : null}
      <H2>오늘의 돌봄</H2>
      {items.length === 0 ? <Card><Soft>오늘 예정된 일정이 없어요. 캘린더에서 새 일정을 추가해 보세요.</Soft></Card> : null}
      {items.map((it) => {
        const done = logsForItemOnDate(logs, it.id, key)[0];
        const by = members.find((m) => m.user_id === done?.actor_user_id)?.display_name;
        return <CheckinCard key={it.id} item={it} done={done} doneBy={by} onCheck={(note) => checkIn(it.id, note)} />;
      })}
      <H2>최근 체크인</H2>
      <Card>
        <LogTimeline logs={recent} members={members} currentUserId={currentUserId ?? ''} onReact={toggleReaction} />
      </Card>
      <Text style={{ height: 8 }} />
    </Screen>
  );
}
