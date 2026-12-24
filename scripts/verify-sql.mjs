// 마이그레이션 0001~0015 을 로컬 PGlite(WASM Postgres)에 적용해 문법·RLS·RPC 동작을 검증한다. (원격 DB 에는 접속하지 않음)
// 사용: npm run verify:sql
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite();
// Supabase 환경 최소 스텁: auth 스키마, auth.uid(), 역할, publication
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_app_meta_data jsonb, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to authenticated, anon;
  grant usage on schema public to authenticated, anon;
  create publication supabase_realtime;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role; -- Supabase 기본값 재현
`);
const dir = new URL('../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
// PGlite 에는 pgcrypto 가 없다 (gen_random_uuid 는 코어 함수라 불필요)
const sql = (f) => readFileSync(new URL(f, dir), 'utf8').replace(/create extension if not exists pgcrypto;/g, '');
for (const f of files) await db.exec(sql(f));
// 멱등성: 0003·0004 를 한 번 더 실행
await db.exec(sql('0003_auth_spaces_realtime.sql'));
await db.exec(sql('0004_user_profiles_auth_provider.sql'));
await db.exec(sql('0005_user_profiles_kakao_synthetic.sql'));
await db.exec(sql('0006_keepalive_ping.sql'));
await db.exec(sql('0007_push_notifications.sql'));
await db.exec(sql('0008_lock_plan_columns.sql'));
await db.exec(sql('0009_iap_transactions.sql'));
await db.exec(sql('0010_care_space_baby.sql'));
await db.exec(sql('0011_checkin_with_members.sql'));
await db.exec(sql('0012_timezone_locale.sql')); // 0012 는 멱등
await db.exec(sql('0013_due_date_consent.sql')); // 0013 는 멱등
await db.exec(sql('0014_schedule_time_window.sql')); // 0014 는 멱등
await db.exec(sql('0015_widget_tokens.sql')); // 0015 는 멱등
console.log('applied (0003~0006 twice):', files.join(', '));

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const C = '00000000-0000-0000-0000-00000000000c';
const D = '00000000-0000-0000-0000-00000000000d';
await db.exec(`insert into auth.users values ('${A}','a@x'),('${B}','b@x'),('${C}','c@x'),('${D}','d@x')`);
// 0004: 공급자 트리거
await db.exec(`insert into auth.users values
  ('00000000-0000-0000-0000-0000000000e1','sjy@privaterelay.appleid.com','{"provider":"apple","providers":["apple"]}','{}'),
  ('00000000-0000-0000-0000-0000000000e2','naver_123@naver.gatjidolbom.invalid','{"provider":"email","providers":["email"]}','{}'),
  ('00000000-0000-0000-0000-0000000000e3','k@x.com','{"provider":"kakao","providers":["kakao","email"]}','{}')`);
await db.exec(`update auth.users set raw_app_meta_data='{"provider":"naver","providers":["naver"]}' where id='00000000-0000-0000-0000-0000000000e3'`);
const prof = (await db.query(`select user_id, auth_provider, email, is_private_relay from public.user_profiles where user_id::text like '%e_' order by user_id`)).rows;
assert.deepEqual(prof.map((r) => r.auth_provider), ['apple', 'naver', 'naver']);
assert.equal(prof[0].is_private_relay, true);
assert.equal(prof[1].email, null);
await db.exec(`insert into auth.users values ('00000000-0000-0000-0000-0000000000e4','m@x.com','{"provider":"email"}','{}')`);
assert.equal((await db.query(`select auth_provider from public.user_profiles where email='m@x.com'`)).rows[0].auth_provider, 'email');
// 0005: 카카오 가상 이메일
await db.exec(`insert into auth.users values ('00000000-0000-0000-0000-0000000000f1','kakao_999@kakao.gatjidolbom.invalid','{"provider":"kakao","providers":["kakao"]}','{"kakao_email":"r@x.com"}')`);
await db.exec(`insert into auth.users values ('00000000-0000-0000-0000-0000000000f2','kakao_998@kakao.gatjidolbom.invalid','{"provider":"email"}','{}')`);
const kp = (await db.query(`select auth_provider, email from public.user_profiles where user_id::text like '%f_' order by user_id`)).rows;
assert.deepEqual(kp.map((r) => r.auth_provider), ['kakao', 'kakao']);
assert.deepEqual(kp.map((r) => r.email), [null, null]);
await db.exec(`delete from auth.users where id::text like '%f_'`);
await db.exec(`delete from auth.users where id::text like '%e_'`);
assert.equal((await db.query(`select count(*)::int n from public.user_profiles where user_id::text like '%e_'`)).rows[0].n, 0);
// 0006: keepalive_ping 은 anon/authenticated 가 호출 가능하고 timestamptz 를 돌려준다
for (const role of ['anon', 'authenticated']) {
  await db.exec(`set role ${role}`);
  try {
    const r = (await db.query(`select public.keepalive_ping() as t`)).rows[0];
    assert.ok(r.t instanceof Date, `keepalive_ping(${role}) should return timestamptz`);
  } finally { await db.exec('reset role'); }
}
const as = async (uid, sql, params) => {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${uid}', false)`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role'); }
};
const fails = async (uid, sql, re, params) => {
  await assert.rejects(() => as(uid, sql, params), (e) => re.test(e.message), `expected failure /${re}/ for: ${sql}`);
};

// 생성
const created = (await as(A, `select * from public.create_care_space_with_owner('우리 가족', '엄마')`)).rows[0];
assert.match(created.invite_code, /^[A-HJ-NP-Z2-9]{8}$/);
const w = (await as(A, `select count(*)::int n from public.task_weights`)).rows[0].n;
assert.equal(w, 7);
await fails(A, `select public.create_care_space_with_owner('또', '엄마')`, /이미 가족 공간/);
await fails(null ?? '00000000-0000-0000-0000-000000000000', `select 1 from public.care_spaces`, /./).catch(() => {});

// RLS: 비구성원은 아무것도 못 본다
assert.equal((await as(B, `select count(*)::int n from public.care_spaces`)).rows[0].n, 0);
assert.equal((await as(B, `select count(*)::int n from public.task_weights`)).rows[0].n, 0);
await fails(B, `insert into public.checkin_logs (space_id, actor_user_id, category, time_slot) values ('${created.id}', '${B}', 'nap', 'night')`, /row-level security/);
await fails(B, `insert into public.care_spaces (name) values ('x')`, /permission denied|row-level/);

// 합류: 소문자/하이픈 허용, 멱등
const code = created.invite_code;
const dashed = (code.slice(0, 4) + '-' + code.slice(4)).toLowerCase();
const joined = (await as(B, `select * from public.join_care_space_by_code($1, '아빠')`, [dashed])).rows[0];
assert.equal(joined.id, created.id);
await as(B, `select * from public.join_care_space_by_code($1, '아빠')`, [code]);
assert.equal((await as(A, `select count(*)::int n from public.space_members`)).rows[0].n, 2);
await fails(B, `select * from public.join_care_space_by_code('ZZZZZZZZ', 'x')`, /찾을 수 없어요/);
// free 플랜 양육자 2명 한도
await fails(C, `select * from public.join_care_space_by_code($1, '삼촌')`, /2명까지/, [code]);
// 구성원은 기록 가능, 서로 보임
await as(B, `insert into public.checkin_logs (space_id, actor_user_id, category, time_slot) values ('${created.id}', '${B}', 'nap', 'night')`);
assert.equal((await as(A, `select count(*)::int n from public.checkin_logs`)).rows[0].n, 1);
// 컬럼 제한: invite_code, space_id 직접 수정 불가
await fails(A, `update public.care_spaces set invite_code = 'AAAAAAAA'`, /permission denied/);
await fails(A, `update public.space_members set space_id = gen_random_uuid()`, /permission denied/);
// 0008: 플랜 컬럼은 클라이언트가 못 바꾼다(이름은 가능). paid 전환은 서버 권한(superuser/service_role)만.
await fails(A, `update public.care_spaces set plan_tier = 'paid'`, /permission denied/);
await fails(A, `update public.care_spaces set ads_removed = true`, /permission denied/);
await fails(A, `update public.care_spaces set archive_retention_days = 9999`, /permission denied/);
await as(A, `update public.care_spaces set name = '우리집'`);
// 0010: 아기 정보는 구성원이 수정 가능, 범위 검사, plan 컬럼은 여전히 거부
await as(A, `update public.care_spaces set baby_name = '하린', baby_birth_date = current_date - 10`);
await fails(A, `update public.care_spaces set baby_birth_date = current_date + 30`, /due_date_consent_required/); // 0013: 동의 없는 미래 날짜 거부
await fails(A, `update public.care_spaces set baby_birth_date = date '1999-12-31'`, /check constraint/);
await fails(A, `update public.care_spaces set baby_birth_date = current_date + 400`, /check constraint|due_date_consent_required/);
await fails(A, `update public.care_spaces set baby_name = repeat('가', 21)`, /check constraint/);
await fails(A, `update public.care_spaces set baby_name = '하린', plan_tier = 'paid'`, /permission denied/);
assert.equal((await db.query(`select name, plan_tier from public.care_spaces where id = '${created.id}'`)).rows[0].plan_tier, 'free');
await db.exec(`set role anon`);
await assert.rejects(() => db.query(`update public.care_spaces set name = 'x'`), /permission denied/);
await db.exec('reset role');
// paid 이면 한도 해제 (서버 측 전환)
await db.exec(`update public.care_spaces set plan_tier = 'paid' where id = '${created.id}'`);
await as(C, `select * from public.join_care_space_by_code($1, '삼촌')`, [code]);

// 0011: 함께 완료(with_user_ids) 제약·트리거. 이 시점 구성원 A·B·C.
{
  const S = created.id;
  const ins = (actor, withIds) => `insert into public.checkin_logs (space_id, actor_user_id, category, time_slot, with_user_ids) values ('${S}', '${actor}', 'nap', 'night', '{${withIds.join(',')}}') returning id`;
  await fails(A, ins(A, [A]), /check constraint/); // 본인 포함 거부
  await fails(A, ins(A, [D]), /구성원만/); // 비구성원 거부
  await fails(A, ins(A, [B, C, '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2']), /check constraint|구성원만/); // 4명 초과 거부
  const lid = (await as(A, ins(A, [B, B, C]))).rows[0].id; // 중복 제거
  const row = async () => (await db.query(`select with_user_ids w from public.checkin_logs where id = '${lid}'`)).rows[0].w;
  assert.deepEqual(await row(), [B, C]);
  assert.equal((await as(B, `select count(*)::int n from public.checkin_logs where '${B}' = any(with_user_ids)`)).rows[0].n, 1);
  // 참여자는 목록을 임의로 바꿀 수 없다(추가·타인 제거 거부), 본인만 빠지기는 허용
  await fails(B, `update public.checkin_logs set with_user_ids = '{}' where id = '${lid}'`, /본인만 빠질 수/);
  await fails(B, `update public.checkin_logs set with_user_ids = '{${B}}' where id = '${lid}'`, /본인만 빠질 수/);
  await as(B, `update public.checkin_logs set with_user_ids = '{${C}}' where id = '${lid}'`);
  assert.deepEqual(await row(), [C]);
  await fails(B, `update public.checkin_logs set with_user_ids = '{${B}}' where id = '${lid}'`, /본인만 빠질 수/);
  // actor 는 자유롭게 수정
  await as(A, `update public.checkin_logs set with_user_ids = '{${B},${C}}' where id = '${lid}'`);
  // 탈퇴(B): 다른 구성원 기록의 공동 수행자 목록에서 제거 -> 이후 기존 탈퇴 검증은 계속된다
  await as(B, `select public.delete_my_account()`);
  assert.deepEqual(await row(), [C]);
  await db.exec(`delete from public.checkin_logs where id = '${lid}'`);
  await db.exec(`insert into auth.users values ('${B}','b@x')`);
  await as(B, `select * from public.join_care_space_by_code($1, '아빠')`, [code]);
  await as(B, `insert into public.checkin_logs (space_id, actor_user_id, category, time_slot) values ('${created.id}', '${B}', 'nap', 'night')`);
  console.log('0011 checkin_with_members checks OK');
}
// 0012: 공간 시간대 + 푸시 토큰 언어
{
  const zone = async (id) => (await db.query(`select time_zone z from public.care_spaces where id = '${id}'`)).rows[0].z;
  assert.equal(await zone(created.id), 'Asia/Seoul'); // 2인자 호출(옛 클라이언트) -> 기본값
  await fails(A, `select public.set_space_time_zone('Mars/Olympus')`, /시간대/);
  await fails(A, `select public.set_space_time_zone('')`, /시간대/);
  await fails(B, `select public.set_space_time_zone('Europe/Madrid')`, /만든 사람만/); // 소유자(먼저 합류)만
  await as(A, `select public.set_space_time_zone('Europe/Madrid')`);
  assert.equal(await zone(created.id), 'Europe/Madrid');
  await fails(A, `update public.care_spaces set time_zone = 'Asia/Tokyo' where id = '${created.id}'`, /permission denied/); // 직접 UPDATE 불가
  // 새 공간: 시간대 인자(3인자) 저장, 잘못된 값 거부
  await fails(D, `select * from public.create_care_space_with_owner('x','y','Nope/Zone')`, /시간대/);
  const dz = (await as(D, `select * from public.create_care_space_with_owner('x','y','America/New_York')`)).rows[0];
  assert.equal(dz.time_zone, 'America/New_York');
  await as(D, `select public.delete_my_account()`);
  // register_push_token: 옛 2인자 호출 호환, 3인자 locale 저장·검증
  const T9 = 'ExponentPushToken[locale-test]';
  await as(A, `select public.register_push_token('${T9}', 'ios')`);
  assert.equal((await db.query(`select locale l from public.push_tokens where token = '${T9}'`)).rows[0].l, null);
  await as(A, `select public.register_push_token('${T9}', 'ios', 'ja')`);
  assert.equal((await db.query(`select locale l from public.push_tokens where token = '${T9}'`)).rows[0].l, 'ja');
  await fails(A, `select public.register_push_token('${T9}', 'ios', 'fr')`, /언어/);
  await as(A, `delete from public.push_tokens where token = '${T9}'`);
  console.log('0012 timezone_locale checks OK');
}
// 0013: 출산 예정일 명시적 동의
{
  const sp = created.id;
  const OUT = '00000000-0000-0000-0000-0000000000f9';
  await db.exec(`insert into auth.users values ('${OUT}','out@x')`);
  const future = (await db.query(`select (current_date + 30)::text d`)).rows[0].d;
  const future2 = (await db.query(`select (current_date + 40)::text d`)).rows[0].d;
  const baby = (d) => `update public.care_spaces set baby_birth_date = ${d ? `'${d}'` : 'null'} where id = '${sp}'`;
  await fails(A, baby(future), /due_date_consent_required/); // 동의 없이 미래 날짜 거부
  await as(A, baby('2020-01-01')); // 과거 날짜 허용
  await fails(OUT, `select public.grant_due_date_consent('${sp}', 'v1')`, /not_member/); // 비구성원 RPC 거부
  await fails(OUT, `select public.withdraw_due_date_consent('${sp}')`, /not_member/);
  await fails(A, `update public.care_spaces set due_consent_at = now() where id = '${sp}'`, /permission denied/); // 직접 consent update 거부
  await as(A, `select public.grant_due_date_consent('${sp}', 'v1')`);
  await as(A, baby(future)); // 동의 후 허용
  const row = (await db.query(`select baby_birth_date::text d, due_consent_at is not null c, due_consent_by, due_consent_version v from public.care_spaces where id = '${sp}'`)).rows[0];
  assert.equal(row.d, future); assert.equal(row.c, true); assert.equal(row.due_consent_by, A); assert.equal(row.v, 'v1');
  await as(B, `select public.withdraw_due_date_consent('${sp}')`); // 구성원 누구나 철회 -> 즉시 삭제
  const after = (await db.query(`select baby_birth_date d, due_consent_at c, due_consent_by b, due_consent_version v from public.care_spaces where id = '${sp}'`)).rows[0];
  assert.deepEqual([after.d, after.c, after.b, after.v], [null, null, null, null]);
  assert.deepEqual((await as(A, `select action from public.due_date_consent_log where space_id = '${sp}' order by id`)).rows.map((r) => r.action), ['grant', 'withdraw']);
  assert.equal((await as(OUT, `select count(*)::int n from public.due_date_consent_log`)).rows[0].n, 0); // 비구성원은 못 본다
  await fails(A, `insert into public.due_date_consent_log (space_id, action) values ('${sp}', 'grant')`, /permission denied/);
  // 기존 저장값(동의 없는 미래 날짜)은 같은 값 update 를 통과하고, 다른 값으로 바꾸면 막힌다
  await db.exec(`alter table public.care_spaces disable trigger care_spaces_due_consent_guard`);
  await db.exec(baby(future));
  await db.exec(`alter table public.care_spaces enable trigger care_spaces_due_consent_guard`);
  await as(A, baby(future));
  await fails(A, baby(future2), /due_date_consent_required/);
  await as(A, `select public.withdraw_due_date_consent('${sp}')`);
  console.log('0013 due-date consent checks OK');
}
// 0009: 인앱결제 거래 기록
{
  const P = '00000000-0000-0000-0000-0000000000b1';
  const Q = '00000000-0000-0000-0000-0000000000b2';
  await db.exec(`insert into auth.users values ('${P}','p@x'),('${Q}','q@x')`);
  await db.exec(`insert into public.iap_transactions (transaction_id, original_transaction_id, product_id, purchased_at, user_id)
    values ('t1','o1','com.yksoon.gatjidolbom.premium_lifetime', now(), '${P}'), ('t2','o2','com.yksoon.gatjidolbom.premium_lifetime', now(), '${Q}')`);
  // RLS: 본인 것만 읽기, 쓰기 불가
  assert.deepEqual((await as(P, `select transaction_id from public.iap_transactions`)).rows.map((r) => r.transaction_id), ['t1']);
  await fails(P, `insert into public.iap_transactions (transaction_id, original_transaction_id, product_id, purchased_at) values ('t3','o3','x', now())`, /permission denied/);
  await fails(P, `update public.iap_transactions set user_id = '${P}' where transaction_id = 't2'`, /permission denied/);
  await db.exec(`set role anon`);
  await assert.rejects(() => db.query(`select * from public.iap_transactions`), /permission denied/);
  await db.exec('reset role');
  // 서비스 역할은 쓸 수 있다
  await db.exec(`set role service_role`);
  await db.exec(`update public.iap_transactions set revoked_at = now() where transaction_id = 't2'`);
  await db.exec('reset role');
  // 탈퇴 후에도 결제 기록은 개인 식별 없이 남는다 (5년 보관)
  await db.exec(`delete from auth.users where id = '${P}'`);
  const kept = (await db.query(`select user_id, original_transaction_id, product_id from public.iap_transactions where transaction_id = 't1'`)).rows[0];
  assert.equal(kept.user_id, null);
  assert.equal(kept.original_transaction_id, 'o1');
  await db.exec(`delete from public.iap_transactions`);
  await db.exec(`delete from auth.users where id = '${Q}'`);
  console.log('0009 iap_transactions checks OK');
}
// 탈퇴: 공간이 남으면 본인 기록 삭제, 마지막 1명이면 공간 삭제
await as(B, `select public.delete_my_account()`);
assert.equal((await db.query(`select count(*)::int n from auth.users where id = '${B}'`)).rows[0].n, 0);
assert.equal((await db.query(`select count(*)::int n from public.checkin_logs`)).rows[0].n, 0);
await as(A, `select public.delete_my_account()`);
await as(C, `select public.delete_my_account()`);
assert.equal((await db.query(`select count(*)::int n from public.care_spaces`)).rows[0].n, 0);
// D: 새 공간 생성 후 혼자 탈퇴 -> 정리
await as(D, `select * from public.create_care_space_with_owner('x','y')`);
await as(D, `select public.delete_my_account()`);
assert.equal((await db.query(`select count(*)::int n from public.space_members`)).rows[0].n, 0);

assert.equal((await db.query(`select count(*)::int n from public.user_profiles where user_id = '${D}'`)).rows[0].n, 0);
await db.exec(`insert into auth.users values ('${A}','a@x','{"provider":"google"}','{}'),('${B}','b@x','{"provider":"apple"}','{}')`);
assert.equal((await as(A, `select count(*)::int n from public.user_profiles`)).rows[0].n, 1);
await fails(A, `update public.user_profiles set auth_provider='apple'`, /permission denied/);

// 0007: 푸시 알림 (push_tokens / notification_prefs / notification_log). cron·pg_net 은 원격 전용이라 여기서는 제외.
{
  const G = '00000000-0000-0000-0000-0000000000a1';
  const H = '00000000-0000-0000-0000-0000000000a2';
  const T1 = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]';
  await db.exec(`insert into auth.users values ('${G}','g@x','{"provider":"google"}','{}'),('${H}','h@x','{"provider":"apple"}','{}')`);
  await as(G, `select * from public.create_care_space_with_owner('알림 가족', '아빠')`);
  const gs = (await as(G, `select id, invite_code from public.care_spaces`)).rows[0];
  await as(H, `select * from public.join_care_space_by_code($1, '엄마')`, [gs.invite_code]);
  // 토큰 등록은 RPC 로만: 직접 insert 는 막힌다, 잘못된 토큰은 거부
  await fails(G, `insert into public.push_tokens (user_id, token, platform) values ('${G}', '${T1}', 'ios')`, /permission denied/);
  await fails(G, `select public.register_push_token('not-a-token', 'ios')`, /푸시 토큰/);
  await fails(G, `select public.register_push_token('${T1}', 'web')`, /플랫폼/);
  await as(G, `select public.register_push_token('${T1}', 'ios')`);
  await as(G, `select public.register_push_token('${T1}', 'ios')`); // upsert
  assert.equal((await as(G, `select count(*)::int n from public.push_tokens`)).rows[0].n, 1);
  assert.equal((await as(H, `select count(*)::int n from public.push_tokens`)).rows[0].n, 0); // 남의 토큰은 안 보인다
  await as(H, `delete from public.push_tokens`); // 남의 토큰은 지워지지 않는다
  assert.equal((await as(G, `select count(*)::int n from public.push_tokens`)).rows[0].n, 1);
  // 같은 기기에서 H 로 로그인 -> 소유자 이전
  await as(H, `select public.register_push_token('${T1}', 'ios')`);
  assert.equal((await as(G, `select count(*)::int n from public.push_tokens`)).rows[0].n, 0);
  assert.equal((await as(H, `select count(*)::int n from public.push_tokens`)).rows[0].n, 1);
  await fails(H, `update public.push_tokens set user_id = '${G}'`, /permission denied/);
  // 설정: 본인 것만, lead 는 0|10
  await as(G, `insert into public.notification_prefs (user_id, schedule_lead_minutes) values ('${G}', 10)`);
  await fails(G, `insert into public.notification_prefs (user_id, schedule_lead_minutes) values ('${G}', 5)`, /./);
  await fails(H, `insert into public.notification_prefs (user_id) values ('${G}')`, /row-level security/);
  await as(H, `insert into public.notification_prefs (user_id, checkin_enabled) values ('${H}', false)`);
  assert.equal((await as(G, `select count(*)::int n from public.notification_prefs`)).rows[0].n, 1);
  await fails(G, `update public.notification_prefs set schedule_lead_minutes = 7 where user_id = '${G}'`, /./);
  // 로그는 클라이언트 접근 전면 차단 + 중복 방지 unique
  const item = (await as(G, `insert into public.schedule_items (space_id, title, category, schedule_type, scheduled_time, recurrence_days)
    select id, '목욕', 'hygiene', 'recurring', '19:30', '{1,2}' from public.care_spaces returning id`)).rows[0];
  await fails(G, `select * from public.notification_log`, /permission denied/);
  await db.exec(`insert into public.notification_log (schedule_item_id, user_id, occurrence_date, kind) values ('${item.id}','${G}','2026-12-07','schedule_on_time')`);
  await assert.rejects(() => db.exec(`insert into public.notification_log (schedule_item_id, user_id, occurrence_date, kind) values ('${item.id}','${G}','2026-12-07','schedule_on_time')`), /duplicate key/);
  await db.exec(`insert into public.notification_log (schedule_item_id, user_id, occurrence_date, kind) values ('${item.id}','${G}','2026-12-07','schedule_lead')`);
  // 계정 삭제 정합성: 토큰·설정·로그가 함께 사라진다
  await as(H, `select public.delete_my_account()`);
  assert.equal((await db.query(`select count(*)::int n from public.push_tokens where user_id = '${H}'`)).rows[0].n, 0);
  assert.equal((await db.query(`select count(*)::int n from public.notification_prefs where user_id = '${H}'`)).rows[0].n, 0);
  await as(G, `select public.delete_my_account()`);
  for (const t of ['push_tokens', 'notification_prefs', 'notification_log']) {
    assert.equal((await db.query(`select count(*)::int n from public.${t}`)).rows[0].n, 0, `${t} should be empty after account deletion`);
  }
  console.log('0007 push notification checks OK');
}
// 0014: window_minutes 컬럼 (null 허용, 15~360 범위)
{
  const col = (await db.query(`select is_nullable from information_schema.columns where table_schema='public' and table_name='schedule_items' and column_name='window_minutes'`)).rows[0];
  assert.equal(col.is_nullable, 'YES');
  const ck = (await db.query(`select conname from pg_constraint where conrelid='public.schedule_items'::regclass and contype='c' and pg_get_constraintdef(oid) like '%window_minutes%'`)).rows;
  assert.ok(ck.length >= 1, '0014 window_minutes check constraint');
  console.log('0014 schedule window checks OK');
}

// 0015: 위젯 토큰 (완료 전용, 소속·만료·폐기·중복 방지)
{
  const U1 = '00000000-0000-0000-0000-0000000000c1';
  const U2 = '00000000-0000-0000-0000-0000000000c2';
  const U3 = '00000000-0000-0000-0000-0000000000c3';
  await db.exec(`insert into auth.users values ('${U1}','u1@x'),('${U2}','u2@x'),('${U3}','u3@x')`);
  await as(U1, `select * from public.create_care_space_with_owner('위젯 가족', '엄마')`);
  await as(U2, `select * from public.create_care_space_with_owner('남의 가족', '아빠')`);
  const sp1 = (await as(U1, `select id from public.care_spaces`)).rows[0].id;
  const sp2 = (await as(U2, `select id from public.care_spaces`)).rows[0].id;
  const tok = 'a'.repeat(64);
  const hash = (await db.query(`select encode(sha256(convert_to('${tok}','utf8')),'hex') h`)).rows[0].h;
  const dow = (await db.query(`select extract(dow from (now() at time zone 'Asia/Seoul'))::int d`)).rows[0].d;
  const today = (await db.query(`select to_char(now() at time zone 'Asia/Seoul','YYYY-MM-DD') d`)).rows[0].d;
  const mk = async (sp, title, extra = '') => (await db.query(`insert into public.schedule_items (space_id, title, category, schedule_type, scheduled_time, recurrence_days ${extra ? ', ' + extra.split('=')[0] : ''}) values ('${sp}','${title}','nap','recurring','10:00','{0,1,2,3,4,5,6}' ${extra ? ', ' + extra.split('=')[1] : ''}) returning id`)).rows[0].id;
  const item1 = await mk(sp1, '낮잠');
  const itemOther = await mk(sp2, '남의 일정');
  const itemOff = await mk(sp1, '쉬는 일정', 'is_active=false');
  const itemNotToday = (await db.query(`insert into public.schedule_items (space_id, title, category, schedule_type, scheduled_time, recurrence_days) values ('${sp1}','다른 요일','nap','recurring','10:00','{${(dow + 1) % 7}}') returning id`)).rows[0].id;
  // 등록: 테이블 직접 접근 불가, 형식·소유 검증
  await fails(U1, `select * from public.widget_tokens`, /permission denied/);
  await fails(U1, `insert into public.widget_tokens (token_hash, user_id, platform) values ('${hash}','${U1}','ios')`, /permission denied/);
  await db.exec('set role anon');
  await assert.rejects(() => db.query(`select * from public.widget_tokens`), /permission denied/);
  await assert.rejects(() => db.query(`select public.register_widget_token('${hash}','ios')`), /permission denied/);
  await assert.rejects(() => db.query(`select public._widget_user('${tok}')`), /permission denied/);
  await db.exec('reset role');
  await fails(U1, `select public.register_widget_token('xyz','ios')`, /올바르지 않은/);
  await fails(U1, `select public.register_widget_token('${hash}','web')`, /플랫폼/);
  await as(U1, `select public.register_widget_token('${hash}','ios')`);
  await as(U1, `select public.register_widget_token('${hash}','ios')`); // 재등록 멱등
  await fails(U2, `select public.register_widget_token('${hash}','ios')`, /이미 사용 중/);
  assert.equal((await db.query(`select count(*)::int n from public.widget_tokens`)).rows[0].n, 1);
  const raw = JSON.stringify((await db.query(`select * from public.widget_tokens`)).rows);
  assert.ok(!raw.includes(tok), '토큰 원문은 저장되지 않는다');
  // 사용자당 5개 유지
  for (let i = 0; i < 7; i++) await as(U1, `select public.register_widget_token($1,'ios')`, [i.toString(16).repeat(64)]);
  assert.equal((await db.query(`select count(*)::int n from public.widget_tokens where user_id = '${U1}'`)).rows[0].n, 5);
  await as(U1, `select public.register_widget_token('${hash}','ios')`);
  // anon: 완료 전용 RPC 호출
  const anon = async (sqlText, params) => { await db.exec('set role anon'); try { return (await db.query(sqlText, params)).rows[0]; } finally { await db.exec('reset role'); } };
  const done = (id, d = today, t = tok) => anon(`select public.widget_complete($1, $2, $3) r`, [t, id, d]).then((x) => x.r);
  assert.equal((await anon(`select public.widget_done_ids($1) r`, [tok])).r.status, 'ok');
  assert.deepEqual((await anon(`select public.widget_done_ids($1) r`, [tok])).r.done_ids, []);
  assert.equal((await anon(`select public.widget_done_ids($1) r`, ['b'.repeat(64)])).r.status, 'unauthorized'); // 위조
  assert.equal((await done(item1, today, 'b'.repeat(64))).status, 'unauthorized');
  assert.equal((await done(item1, today, '')).status, 'unauthorized');
  assert.equal((await done(itemOther)).status, 'gone'); // 다른 공간 일정
  assert.equal((await done(itemOff)).status, 'gone'); // 쉬는 중
  assert.equal((await done(itemNotToday)).status, 'gone'); // 오늘 해당 없음
  assert.equal((await done('00000000-0000-0000-0000-0000000000ff')).status, 'gone');
  assert.equal((await done(item1, '2020-01-01')).status, 'stale'); // 날짜 다름
  assert.equal((await done(item1, 'garbage')).status, 'stale');
  assert.equal((await db.query(`select count(*)::int n from public.checkin_logs where schedule_item_id = '${item1}'`)).rows[0].n, 0);
  const ok1 = await done(item1);
  assert.equal(ok1.status, 'ok');
  assert.deepEqual(ok1.done_ids, [item1]);
  // 연속 탭·동시 요청: 기록은 1건
  const rs = await Promise.all([done(item1), done(item1), done(item1)]);
  assert.ok(rs.every((r) => r.status === 'already'));
  assert.equal((await db.query(`select count(*)::int n, min(actor_user_id::text) a, min(cardinality(with_user_ids))::int w from public.checkin_logs where schedule_item_id = '${item1}'`)).rows[0].n, 1);
  const lg = (await db.query(`select actor_user_id a, with_user_ids w, category c, time_slot s from public.checkin_logs where schedule_item_id = '${item1}'`)).rows[0];
  assert.deepEqual([lg.a, lg.w, lg.c], [U1, [], 'nap']);
  assert.ok(['weekday_day','weekday_evening','night','weekend'].includes(lg.s));
  // 위젯 토큰으로는 다른 어떤 것도 못 한다(테이블·일반 RPC)
  await db.exec('set role anon');
  await assert.rejects(() => db.query(`select count(*)::int n from public.checkin_logs`), /permission denied/); // anon 은 기록을 읽지 못한다
  await assert.rejects(() => db.query(`select * from public.schedule_items`), /permission denied/);
  await db.exec('reset role');
  // 만료(90일 미사용), 폐기
  await db.exec(`update public.widget_tokens set last_used_at = now() - interval '91 days' where token_hash = '${hash}'`);
  assert.equal((await done(item1)).status, 'unauthorized');
  await db.exec(`update public.widget_tokens set last_used_at = now() - interval '2 days' where token_hash = '${hash}'`);
  assert.equal((await anon(`select public.widget_done_ids($1) r`, [tok])).r.status, 'ok');
  assert.ok((await db.query(`select last_used_at > now() - interval '1 hour' f from public.widget_tokens where token_hash = '${hash}'`)).rows[0].f, '하루 지나면 last_used_at 갱신');
  await as(U2, `select public.revoke_widget_token('${hash}')`); // 남의 것은 지워지지 않는다
  assert.equal((await db.query(`select count(*)::int n from public.widget_tokens where token_hash = '${hash}'`)).rows[0].n, 1);
  await as(U1, `select public.revoke_widget_token('${hash}')`);
  assert.equal((await done(item1)).status, 'unauthorized');
  // 공간이 없어지면(탈퇴) 토큰도 사라진다
  await as(U1, `select public.register_widget_token('${hash}','ios')`);
  await as(U1, `select public.delete_my_account()`);
  assert.equal((await db.query(`select count(*)::int n from public.widget_tokens where user_id = '${U1}'`)).rows[0].n, 0);
  await as(U2, `select public.delete_my_account()`);
  await db.exec(`delete from auth.users where id = '${U3}'`);
  console.log('0015 widget_tokens checks OK');
}
const pub = (await db.query(`select tablename from pg_publication_tables where pubname='supabase_realtime' order by 1`)).rows.map((r) => r.tablename);
assert.deepEqual(pub, ['care_spaces', 'checkin_logs', 'schedule_items', 'space_members', 'task_weights']);
console.log('SQL verification OK');
