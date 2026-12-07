import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Badge, Button, Card, Soft } from './ui';
import { timeLabel } from '@/domain/kst';
import { CATEGORY_EMOJI, CATEGORY_LABEL, type CheckinLog, type ScheduleItem } from '@/domain/types';
import { colors } from '@/theme';

/** 원탭 체크인 카드. 이 카드 주변에는 광고를 두지 않는다. */
export function CheckinCard({ item, done, doneBy, onCheck }: { item: ScheduleItem; done?: CheckinLog; doneBy?: string; onCheck: (note: string) => void }) {
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  return (
    <Card style={done && { backgroundColor: colors.sageSoft }}>
      <View style={styles.top}>
        <Text style={styles.time}>{item.scheduled_time}</Text>
        <Badge label={`${CATEGORY_EMOJI[item.category]} ${CATEGORY_LABEL[item.category]}`} />
      </View>
      <Text style={styles.title}>{item.title}</Text>
      {done ? (
        <Soft>✓ {doneBy} · {timeLabel(new Date(done.checked_at))}에 챙겼어요{done.note ? ` · “${done.note}”` : ''}</Soft>
      ) : (
        <View style={{ gap: 8 }}>
          {open ? <TextInput testID={`note-${item.id}`} value={note} onChangeText={setNote} placeholder="한 줄 메모 (선택)" placeholderTextColor={colors.textSoft} style={styles.input} maxLength={80} /> : null}
          <View style={styles.actions}>
            <View style={{ flex: 1 }}>
              <Button testID={`checkin-${item.id}`} label="챙겼어요" onPress={() => { onCheck(note); setNote(''); setOpen(false); }} />
            </View>
            <Button label={open ? '메모 닫기' : '메모'} tone="ghost" onPress={() => setOpen((o) => !o)} />
          </View>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  time: { fontSize: 15, fontWeight: '800', color: colors.sageDark },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  actions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 10, backgroundColor: colors.bg, color: colors.text },
});
