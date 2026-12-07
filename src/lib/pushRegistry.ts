import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizePrefs, type NotificationPrefs } from './pushPrefs';

/** 토큰 등록 (RPC: 같은 기기에서 계정이 바뀌어도 소유자가 현재 사용자로 이전된다). */
export async function registerPushToken(client: SupabaseClient, token: string, platform: 'ios' | 'android'): Promise<void> {
  const { error } = await client.rpc('register_push_token', { p_token: token, p_platform: platform });
  if (error) throw error;
}

/** 로그아웃·탈퇴 전에 이 기기 토큰을 지운다 (RLS: 본인 것만 삭제 가능). */
export async function removePushToken(client: SupabaseClient, token: string): Promise<void> {
  const { error } = await client.from('push_tokens').delete().eq('token', token);
  if (error) throw error;
}

export async function loadPrefs(client: SupabaseClient, userId: string): Promise<NotificationPrefs> {
  const { data, error } = await client.from('notification_prefs').select('schedule_enabled,schedule_lead_minutes,checkin_enabled').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return normalizePrefs(data);
}

export async function savePrefs(client: SupabaseClient, userId: string, prefs: NotificationPrefs): Promise<void> {
  const { error } = await client.from('notification_prefs').upsert({ user_id: userId, ...prefs, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) throw error;
}
