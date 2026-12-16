import { currentLocale, t } from '@/i18n';

/** 서버(RPC raise exception) 원문 → serverErrors.* 키. 원문은 supabase/migrations 0001·0003·0007·0011·0012·0013 과 정확히 일치해야 한다.
 *  0013 due_date_consent_required 는 domain/dueConsent.ts 가 처리하므로 여기에 넣지 않는다. */
const TABLE: readonly (readonly [string, string])[] = [
  ["로그인이 필요해요.", 'notAuthenticated'],
  ["not authenticated", 'notAuthenticated'],
  ["공간 이름은 20자, 호칭은 12자 이내로 적어 주세요.", 'nameLength'],
  ["호칭은 12자 이내로 적어 주세요.", 'displayLength'],
  ["이미 가족 공간에 속해 있어요.", 'alreadyInSpace'],
  ["이미 다른 가족 공간에 속해 있어요.", 'alreadyInOtherSpace'],
  ["초대 코드를 다시 확인해 주세요.", 'inviteCheck'],
  ["초대 코드를 찾을 수 없어요. 코드를 다시 확인해 주세요.", 'inviteNotFound'],
  ["무료 플랜은 양육자 2명까지 함께할 수 있어요. 이 공간은 이미 가득 찼어요.", 'spaceFull'],
  ["올바르지 않은 푸시 토큰이에요.", 'invalidPushToken'],
  ["올바르지 않은 플랫폼이에요.", 'invalidPlatform'],
  ["올바르지 않은 시간대예요.", 'invalidTimeZone'],
  ["올바르지 않은 언어예요.", 'invalidLocale'],
  ["가족 공간이 없어요.", 'noSpace'],
  ["공간을 만든 사람만 시간대를 바꿀 수 있어요.", 'ownerOnlyTimeZone'],
  ["같은 돌봄 공간의 구성원만 함께한 사람으로 기록할 수 있어요.", 'withMembersOnly'],
  ["함께한 사람 목록은 기록한 사람만 바꾸거나, 본인만 빠질 수 있어요.", 'withMembersEdit'],
  ["not_member", 'notMember'],
];
const BY_MESSAGE = new Map<string, string>(TABLE);

/** 서버 원문(trim) 정확 일치 시 현재 언어 문구, 아니면 null. */
export function mapServerMessage(msg: string): string | null {
  const key = BY_MESSAGE.get(msg.trim());
  return key ? t(`serverErrors.${key}`) : null;
}

/** 표에 없는 한글 원문을 노출해도 되는지(ko 일 때만). */
export function allowRawHangul(): boolean {
  return currentLocale() === 'ko';
}
