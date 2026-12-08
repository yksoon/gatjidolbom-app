// Supabase Edge Function (Deno): 인앱결제(비소모성 평생 이용권) 서버 검증 + App Store Server Notifications V2 수신.
//
// 1) 앱 -> POST {jws} + 로그인 사용자 Authorization(JWT)
//    -> StoreKit 2 서명 트랜잭션(JWS)을 Apple Root CA G3 체인으로 검증, bundleId·productId·환불 여부 확인
//    -> iap_transactions 기록(service_role) -> 사용자의 가족 공간 plan_tier = 'paid' (공간 단위 구매).
// 2) Apple -> POST {signedPayload} (V2 알림, Authorization 없음): 서명 검증 후 REFUND/REVOKE 이면 해당 거래를 회수하고
//    같은 공간에 다른 유효 거래가 없으면 plan_tier = 'free' 로 되돌린다. 알림 URL 은 ASC 의 앱 정보에 등록한다.
// verify_jwt=false (config.toml): Publishable 키 호환·Apple 알림 때문에 게이트웨이 검증을 끄고, 함수 안에서 getUser(jwt)로 직접 검증한다.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { IapError, MSG_IAP_INVALID, MSG_IAP_OWNED_BY_OTHER, MSG_IAP_REVOKED, acceptTransaction, verifySignedTransaction } from './helpers.ts';
import { resolveServiceKey } from '../_shared/keys.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (req: Request) => Response | Promise<Response>): void };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
const fail = (status: number, message: string, code = 'iap_failed') => json({ error: code, message }, status);

const PAID_RETENTION_DAYS = 3650;

type Admin = ReturnType<typeof createClient>;

async function setSpacePlan(admin: Admin, spaceId: string, paid: boolean) {
  const { error } = await admin
    .from('care_spaces')
    .update(paid ? { plan_tier: 'paid', ads_removed: true, archive_retention_days: PAID_RETENTION_DAYS, subscription_expires_at: null } : { plan_tier: 'free', ads_removed: false, archive_retention_days: 30 })
    .eq('id', spaceId);
  if (error) throw new Error('plan-update');
}

/** 앱에서 온 구매 검증 */
async function handlePurchase(admin: Admin, req: Request, jws: string) {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return fail(401, '로그인이 필요해요.', 'unauthorized');
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) return fail(401, '로그인이 필요해요.', 'unauthorized');
  const uid = userData.user.id;

  const tx = acceptTransaction(await verifySignedTransaction(jws));

  const { data: member } = await admin.from('space_members').select('space_id').eq('user_id', uid).limit(1).maybeSingle();
  const spaceId = (member as { space_id?: string } | null)?.space_id;
  if (!spaceId) return fail(409, '가족 공간을 먼저 만들어 주세요.', 'no_space');

  // 같은 Apple 계정의 구매가 다른 사용자에게 연결돼 있으면 거절한다(탈퇴로 user_id 가 비었으면 다시 연결 가능).
  const { data: prior } = await admin.from('iap_transactions').select('user_id, transaction_id, revoked_at').eq('original_transaction_id', tx.originalTransactionId);
  const rows = (prior ?? []) as { user_id: string | null; transaction_id: string; revoked_at: string | null }[];
  // 환불로 회수된 거래의 예전 JWS 를 다시 보내 되살리지 못하게 한다.
  if (rows.some((r) => r.transaction_id === tx.transactionId && r.revoked_at)) return fail(409, MSG_IAP_REVOKED, 'revoked');
  if (rows.some((r) => r.user_id && r.user_id !== uid)) return fail(409, MSG_IAP_OWNED_BY_OTHER, 'owned_by_other');

  const { error } = await admin.from('iap_transactions').upsert(
    {
      transaction_id: tx.transactionId,
      original_transaction_id: tx.originalTransactionId,
      product_id: tx.productId,
      purchased_at: tx.purchasedAt,
      user_id: uid,
      space_id: spaceId,
    },
    { onConflict: 'transaction_id', ignoreDuplicates: false },
  );
  if (error) throw new Error('tx-upsert');
  await setSpacePlan(admin, spaceId, true);
  return json({ ok: true, plan_tier: 'paid' });
}

/** App Store Server Notifications V2 */
async function handleNotification(admin: Admin, signedPayload: string) {
  const note = (await verifySignedTransaction(signedPayload)) as unknown as { notificationType?: string; data?: { signedTransactionInfo?: string } };
  const type = note.notificationType;
  if ((type === 'REFUND' || type === 'REVOKE') && note.data?.signedTransactionInfo) {
    const info = await verifySignedTransaction(note.data.signedTransactionInfo);
    if (info.transactionId) {
      const { data: row } = await admin.from('iap_transactions').select('space_id').eq('transaction_id', info.transactionId).maybeSingle();
      await admin.from('iap_transactions').update({ revoked_at: new Date(info.revocationDate ?? Date.now()).toISOString() }).eq('transaction_id', info.transactionId);
      const spaceId = (row as { space_id?: string | null } | null)?.space_id;
      if (spaceId) {
        const { count } = await admin.from('iap_transactions').select('transaction_id', { count: 'exact', head: true }).eq('space_id', spaceId).is('revoked_at', null);
        if (!count) await setSpacePlan(admin, spaceId, false);
      }
    }
  }
  return json({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const service = resolveServiceKey((k) => Deno.env.get(k));
    if (!url || !service) return fail(500, '서버 설정 오류예요.');
    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    const body = await req.json().catch(() => ({}));
    if (typeof body?.signedPayload === 'string') return await handleNotification(admin, body.signedPayload);
    if (typeof body?.jws === 'string' && body.jws) return await handlePurchase(admin, req, body.jws);
    return fail(400, '잘못된 요청이에요.', 'bad_request');
  } catch (e) {
    if (e instanceof IapError) return fail(e.status, e.message, e.code);
    console.error('[iap-verify] unexpected', e instanceof Error ? e.message : 'error'); // JWS·토큰은 로그에 남기지 않는다
    return fail(500, MSG_IAP_INVALID);
  }
});
