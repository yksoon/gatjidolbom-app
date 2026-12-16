// schedule-notify / checkin-notify 공용 순수 로직 (Deno·Jest 양쪽에서 import 가능: 외부 의존성 없음).
// 일정 도래 계산 기준은 공간별 시간대(care_spaces.time_zone, IANA, DST 반영). 없으면 Asia/Seoul. 문구는 토큰 locale(ko|en|ja|es, null→ko).

export const DEFAULT_TIME_ZONE = 'Asia/Seoul';
const pad = (n: number) => String(n).padStart(2, '0');

export type LeadMinutes = 0 | 10;

export interface NotifyScheduleItem {
  id: string;
  space_id: string;
  title: string;
  schedule_type: 'recurring' | 'one_off';
  /** 'HH:mm' 또는 Postgres time 형식 'HH:mm:ss' */
  scheduled_time: string | null;
  /** 'YYYY-MM-DD' */
  scheduled_date: string | null;
  /** 0=일 .. 6=토 */
  recurrence_days: number[] | null;
  is_active: boolean;
}

export interface NotifyMember {
  space_id: string;
  user_id: string;
  display_name: string;
}

export interface NotifyPrefs {
  user_id: string;
  schedule_enabled: boolean;
  schedule_lead_minutes: number;
  checkin_enabled: boolean;
}

export interface PushToken {
  user_id: string;
  token: string;
  /** ko|en|ja|es. null·없음·알 수 없는 값은 ko (옛 클라이언트 호환). */
  locale?: string | null;
}

export type Lang = 'ko' | 'en' | 'ja' | 'es';
export function resolveLang(l: string | null | undefined): Lang {
  return l === 'en' || l === 'ja' || l === 'es' || l === 'ko' ? l : 'ko';
}
/** 언어별 앱 표시 이름(알림 title). */
export const APP_TITLE: Record<Lang, string> = { ko: '같이돌봄', en: 'GatjiCare', ja: 'いっしょ育児', es: 'Crianza Juntos' };

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  channelId: 'default';
  /** iOS 알림 액션 카테고리 (일정 알림의 '완료' 버튼). 체크인 알림에는 없다. */
  categoryId?: string;
  data: Record<string, string>;
}

export interface ScheduleLogKey {
  schedule_item_id: string;
  user_id: string;
  occurrence_date: string;
  kind: 'schedule_on_time' | 'schedule_lead';
}

/** 기본 설정: 일정·체크인 알림 모두 켜짐, 정시. */
export const DEFAULT_PREFS = { schedule_enabled: true, schedule_lead_minutes: 0, checkin_enabled: true } as const;

export function normalizeLead(v: number | null | undefined): LeadMinutes {
  return v === 10 ? 10 : 0;
}

/** 'HH:mm[:ss]' -> 'HH:mm' (형식이 이상하면 null) */
export function hhmm(t: string | null | undefined): string | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(t ?? '');
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return `${pad(h)}:${pad(mi)}`;
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
const DOW: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** IANA 시간대로 해석 가능한가(잘못된 값은 기본 시간대로 대체하기 위함). */
export function safeZone(zone: string | null | undefined): string {
  if (!zone) return DEFAULT_TIME_ZONE;
  try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); return zone; } catch { return DEFAULT_TIME_ZONE; }
}

/** 분 단위로 내림한 해당 시간대의 날짜·시각·요일(DST 반영). 기본 Asia/Seoul. */
export function zonedMinute(date: Date, zone: string = DEFAULT_TIME_ZONE) {
  const floored = new Date(Math.floor(date.getTime() / 60000) * 60000);
  const z = safeZone(zone);
  let f = fmtCache.get(z);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' });
    fmtCache.set(z, f);
  }
  const m: Record<string, string> = {};
  for (const p of f.formatToParts(floored)) m[p.type] = p.value;
  return {
    dateKey: `${m.year}-${pad(Number(m.month))}-${pad(Number(m.day))}`,
    hhmm: `${pad(Number(m.hour) % 24)}:${pad(Number(m.minute))}`,
    dow: DOW[m.weekday] ?? 0,
  };
}

/** 하위 호환: Asia/Seoul 기준. */
export function kstMinute(date: Date) {
  return zonedMinute(date, DEFAULT_TIME_ZONE);
}

/**
 * 지금(now) 보내야 하는 일정인가? lead 분 뒤의 공간 시간대 시각이 일정 시각과 같으면 true.
 * 반환: 발생일(occurrence_date, 일정이 실제로 일어나는 KST 날짜) 또는 null.
 * 23:55 일정의 10분 전 알림은 전날 23:45 에 가며, occurrence_date 는 일정 당일이다.
 */
export function matchOccurrence(item: NotifyScheduleItem, now: Date, lead: LeadMinutes, zone: string = DEFAULT_TIME_ZONE): string | null {
  if (!item.is_active) return null;
  const time = hhmm(item.scheduled_time);
  if (!time) return null;
  const target = zonedMinute(new Date(now.getTime() + lead * 60000), zone);
  if (target.hhmm !== time) return null;
  if (item.schedule_type === 'recurring') {
    return (item.recurrence_days ?? []).includes(target.dow) ? target.dateKey : null;
  }
  return item.scheduled_date === target.dateKey ? target.dateKey : null;
}

export function scheduleBody(title: string, lead: LeadMinutes, lang: Lang = 'ko'): string {
  switch (lang) {
    case 'en': return lead === 10 ? `'${title}' is in 10 minutes` : `It's time for '${title}'`;
    case 'ja': return lead === 10 ? `「${title}」の10分前です` : `「${title}」の時間です`;
    case 'es': return lead === 10 ? `«${title}» en 10 minutos` : `Es hora de «${title}»`;
    default: return lead === 10 ? `'${title}' 10분 전이에요` : `'${title}' 시간이에요`;
  }
}

export const logKeyString = (k: ScheduleLogKey) => `${k.schedule_item_id}|${k.user_id}|${k.occurrence_date}|${k.kind}`;

export interface ScheduleNotifyInput {
  now: Date;
  items: NotifyScheduleItem[];
  members: NotifyMember[];
  prefs: NotifyPrefs[];
  tokens: PushToken[];
  /** space_id -> IANA 시간대. 없으면 Asia/Seoul. */
  timeZones?: Record<string, string | null | undefined>;
  /** 이미 보낸 기록 (logKeyString 형태). 중복 발송 방지 */
  alreadySent?: Set<string>;
}

export interface ScheduleNotifyPlan {
  messages: PushMessage[];
  /** messages 와 같은 순서가 아닌, 발송 전 선점(claim)할 로그 키 */
  logs: { key: ScheduleLogKey; messages: PushMessage[] }[];
}

/** 일정 알림 발송 대상 계산: 같은 공간 멤버 전원(본인 설정이 꺼져 있으면 제외), 사용자별 lead 반영. */
export function planScheduleNotifications(input: ScheduleNotifyInput): ScheduleNotifyPlan {
  const prefsBy = new Map(input.prefs.map((p) => [p.user_id, p]));
  const tokensBy = new Map<string, PushToken[]>();
  for (const t of input.tokens) tokensBy.set(t.user_id, [...(tokensBy.get(t.user_id) ?? []), t]);
  const membersBySpace = new Map<string, NotifyMember[]>();
  for (const m of input.members) membersBySpace.set(m.space_id, [...(membersBySpace.get(m.space_id) ?? []), m]);
  const sent = input.alreadySent ?? new Set<string>();

  const logs: ScheduleNotifyPlan['logs'] = [];
  for (const item of input.items) {
    for (const m of membersBySpace.get(item.space_id) ?? []) {
      const pref = prefsBy.get(m.user_id);
      if (pref && !pref.schedule_enabled) continue;
      const lead = normalizeLead(pref?.schedule_lead_minutes);
      const occurrence = matchOccurrence(item, input.now, lead, safeZone(input.timeZones?.[item.space_id]));
      if (!occurrence) continue;
      const tokens = tokensBy.get(m.user_id) ?? [];
      if (tokens.length === 0) continue;
      const key: ScheduleLogKey = {
        schedule_item_id: item.id,
        user_id: m.user_id,
        occurrence_date: occurrence,
        kind: lead === 10 ? 'schedule_lead' : 'schedule_on_time',
      };
      if (sent.has(logKeyString(key))) continue;
      logs.push({
        key,
        messages: tokens.map((tk) => {
          const lang = resolveLang(tk.locale);
          return {
          to: tk.token, title: APP_TITLE[lang], body: scheduleBody(item.title, lead, lang), sound: 'default' as const, channelId: 'default' as const, categoryId: 'schedule_done',
          data: { type: 'schedule', itemId: item.id, occurrenceDate: key.occurrence_date },
          };
        }),
      });
    }
  }
  return { messages: logs.flatMap((l) => l.messages), logs };
}

/** 마지막 글자 받침 유무로 을/를 선택 (한글이 아니면 '를'). */
export function eulReul(word: string): '을' | '를' {
  const ch = word.trim().slice(-1);
  if (!ch) return '를';
  const code = ch.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return '를';
  return (code - 0xac00) % 28 === 0 ? '를' : '을';
}


/** '아빠가'/'엄마가' 처럼 이름 뒤 조사 이/가 선택. */
export function iGa(word: string): '이' | '가' {
  const ch = word.trim().slice(-1);
  const code = ch.charCodeAt(0);
  if (!ch || code < 0xac00 || code > 0xd7a3) return '가';
  return (code - 0xac00) % 28 === 0 ? '가' : '이';
}

const FAMILY_WORD: Record<Lang, string> = { ko: '가족', en: 'Someone', ja: '家族', es: 'Alguien' };

export interface CheckinNotifyInput {
  spaceId: string;
  actorUserId: string;
  /** 일정 제목, 없으면 카테고리 라벨/메모 */
  taskTitle: string;
  actorName: string;
  members: NotifyMember[];
  prefs: NotifyPrefs[];
  tokens: PushToken[];
  checkinId: string;
  /** 함께 완료로 기록된 공동 수행자 (actor 제외). 없으면 []. */
  withUserIds?: string[];
  /** 공동 수행자 이름 (함께 알림 문구용, actor 제외) */
  withNames?: string[];
}

/** 체크인 알림: 체크인한 본인은 제외, 같은 공간의 checkin_enabled 인 멤버에게만. */
export function planCheckinNotifications(input: CheckinNotifyInput): PushMessage[] {
  const prefsBy = new Map(input.prefs.map((p) => [p.user_id, p]));
  const withIds = new Set(input.withUserIds ?? []);
  const task = input.taskTitle;
  const out: PushMessage[] = [];
  const memberIds = new Set(input.members.filter((m) => m.space_id === input.spaceId).map((m) => m.user_id));
  const bodyFor = (lang: Lang, uid: string): string => {
    const name = input.actorName.trim() || FAMILY_WORD[lang];
    const names = [name, ...(input.withNames ?? []).map((n) => n.trim()).filter(Boolean)];
    const mode = withIds.size === 0 ? 'plain' : withIds.has(uid) ? 'toWith' : 'toOthers';
    switch (lang) {
      case 'en':
        return mode === 'plain' ? `${name} completed '${task}'` : mode === 'toWith' ? `${name} logged '${task}' as done together` : `${names.join(', ')} completed '${task}' together`;
      case 'ja':
        return mode === 'plain' ? `${name}が「${task}」を完了しました` : mode === 'toWith' ? `${name}が「${task}」を一緒に完了として記録しました` : `${names.join('・')}が一緒に「${task}」を完了しました`;
      case 'es':
        return mode === 'plain' ? `${name} completó «${task}»` : mode === 'toWith' ? `${name} registró «${task}» como hecho en conjunto` : `${names.join(', ')} completaron «${task}» juntos`;
      default: {
        const allNames = names.join('·');
        // 함께 기록에 포함된 사람: "엄마가 '목욕'을 함께 완료로 기록했어요" / 그 외: "엄마·아빠가 함께 '목욕'을 완료했어요"
        return mode === 'plain' ? `${name}${iGa(name)} '${task}'${eulReul(task)} 완료했어요`
          : mode === 'toWith' ? `${name}${iGa(name)} '${task}'${eulReul(task)} 함께 완료로 기록했어요`
          : `${allNames}${iGa(allNames)} 함께 '${task}'${eulReul(task)} 완료했어요`;
      }
    }
  };
  for (const uid of memberIds) {
    if (uid === input.actorUserId) continue;
    const pref = prefsBy.get(uid);
    if (pref && !pref.checkin_enabled) continue;
    for (const t of input.tokens) {
      if (t.user_id !== uid) continue;
      const lang = resolveLang(t.locale);
      out.push({ to: t.token, title: APP_TITLE[lang], body: bodyFor(lang, uid), sound: 'default', channelId: 'default', data: { type: 'checkin', checkinId: input.checkinId } });
    }
  }
  return out;
}

export function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export interface ExpoTicket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

/** Expo 응답 tickets(요청 순서와 동일)에서 DeviceNotRegistered 토큰을 골라낸다. */
export function deadTokens(messages: { to: string }[], tickets: ExpoTicket[]): string[] {
  const dead: string[] = [];
  tickets.forEach((t, i) => {
    if (t?.status === 'error' && t.details?.error === 'DeviceNotRegistered' && messages[i]) dead.push(messages[i].to);
  });
  return dead;
}

/** 공유 시크릿 비교 (길이가 달라도 시간차를 줄이기 위해 전체 순회). */
export function secretsEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  let diff = a.length ^ b.length;
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export function isExpoPushToken(t: string): boolean {
  return /^(Expo|Exponent)PushToken\[[^\]]+\]$/.test(t);
}
