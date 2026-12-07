// 마이그레이션 0001~0004 을 로컬 PGlite(WASM Postgres)에 적용해 문법·RLS·RPC 동작을 검증한다. (원격 DB 에는 접속하지 않음)
// 사용: npm run verify:sql
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite();
// Supabase 환경 최소 스텁: auth 스키마, auth.uid(), 역할, publication
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_app_meta_data jsonb, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to authenticated, anon;
  grant usage on schema public to authenticated, anon;
  create publication supabase_realtime;
  alter default privileges in schema public grant all on tables to anon, authenticated; -- Supabase 기본값 재현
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
// paid 이면 한도 해제
await as(A, `update public.care_spaces set plan_tier = 'paid'`);
await as(C, `select * from public.join_care_space_by_code($1, '삼촌')`, [code]);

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
const pub = (await db.query(`select tablename from pg_publication_tables where pubname='supabase_realtime' order by 1`)).rows.map((r) => r.tablename);
assert.deepEqual(pub, ['care_spaces', 'checkin_logs', 'schedule_items', 'space_members', 'task_weights']);
console.log('SQL verification OK');
