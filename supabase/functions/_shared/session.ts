// naver-auth / kakao-auth 공용: 가상 이메일 사용자를 "확인 완료" 상태로 보장하고 Supabase 세션을 발급한다. (Deno 런타임 전용)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { isEmailExistsError } from '../naver-auth/helpers.ts';
import { resolvePublishableKey, resolveServiceKey } from './keys.ts';

declare const Deno: { env: { get(k: string): string | undefined } };

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface SessionInput {
  /** 로그 접두어 (예: 'naver-auth'). 토큰·이메일은 로그에 남기지 않는다. */
  tag: string;
  email: string;
  app_metadata: Record<string, unknown>;
  user_metadata: Record<string, unknown>;
}

export async function issueSessionForEmail({ tag, email, app_metadata, user_metadata }: SessionInput) {
  const url = Deno.env.get('SUPABASE_URL');
  const service = resolveServiceKey((k) => Deno.env.get(k));
  const anon = resolvePublishableKey((k) => Deno.env.get(k));
  if (!url || !service || !anon) throw new HttpError(500, '서버 설정 오류예요.');
  const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });

  // 1) 사용자를 "이메일 확인 완료" 상태로 보장한다. (미확인 사용자에게는 magiclink 토큰이 가입 확인용이라 verifyOtp 가 실패한다)
  let userId: string | undefined;
  const created = await admin.auth.admin.createUser({ email, email_confirm: true, app_metadata, user_metadata });
  if (!created.error && created.data.user) {
    userId = created.data.user.id;
  } else if (isEmailExistsError(created.error)) {
    // 이미 있는 사용자(미확인 상태 포함): generateLink 응답으로 id 를 찾아 확인 처리한다.
    const existing = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    userId = existing.data?.user?.id;
    if (userId) {
      const upd = await admin.auth.admin.updateUserById(userId, { email_confirm: true, app_metadata, user_metadata });
      if (upd.error) {
        console.error(`[${tag}] step=updateUser`, upd.error.code ?? upd.error.status);
        throw new HttpError(500, '세션을 만들지 못했어요.');
      }
    } else {
      console.error(`[${tag}] step=findUser`, existing.error?.code ?? existing.error?.status);
    }
  } else {
    console.error(`[${tag}] step=createUser`, created.error?.code ?? created.error?.status);
  }
  if (!userId) throw new HttpError(500, '세션을 만들지 못했어요.');

  // 2) 확인된 사용자에 대해 magic link 토큰 발급 -> verifyOtp
  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  const hashed = link.data?.properties?.hashed_token;
  if (link.error || !hashed) {
    console.error(`[${tag}] step=generateLink`, link.error?.code ?? link.error?.status);
    throw new HttpError(500, '로그인 링크를 만들지 못했어요.');
  }

  const anonClient = createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } });
  let verified = await anonClient.auth.verifyOtp({ token_hash: hashed, type: 'magiclink' });
  if (verified.error || !verified.data.session) {
    console.error(`[${tag}] step=verifyOtp(magiclink)`, verified.error?.code ?? verified.error?.status);
    verified = await anonClient.auth.verifyOtp({ token_hash: hashed, type: 'email' });
  }
  if (verified.error || !verified.data.session) {
    console.error(`[${tag}] step=verifyOtp(email)`, verified.error?.code ?? verified.error?.status);
    throw new HttpError(500, '세션을 만들지 못했어요.');
  }
  return verified.data.session;
}
