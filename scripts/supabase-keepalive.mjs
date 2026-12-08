// Supabase 무료 플랜 7일 비활동 일시 정지 방지: PostgREST 로 실제 DB 쿼리를 1회 보낸다.
// 사용: node scripts/supabase-keepalive.mjs   (키는 .env 의 EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY 만 읽는다. 로그에 키·응답 본문은 남기지 않는다.)
// 루프(48시간마다): node scripts/supabase-keepalive.mjs --loop   (PID 파일 logs/keepalive.pid 로 중복 방지)
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const logDir = new URL('logs/', root);
const logFile = new URL('logs/keepalive.log', root);
const pidFile = new URL('logs/keepalive.pid', root);
const INTERVAL_MS = 48 * 60 * 60 * 1000;
const MAX_LINES = 100;

function readEnv() {
  const out = {};
  let text = '';
  try { text = readFileSync(new URL('.env', root), 'utf8'); } catch { /* process.env 로 폴백 */ }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(EXPO_PUBLIC_SUPABASE_URL|EXPO_PUBLIC_SUPABASE_ANON_KEY)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return {
    url: (out.EXPO_PUBLIC_SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, ''),
    key: out.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  };
}

function log(step, status) {
  mkdirSync(logDir, { recursive: true });
  appendFileSync(logFile, `${new Date().toISOString()} ${step} ${status}\n`);
  const lines = readFileSync(logFile, 'utf8').split('\n').filter(Boolean);
  if (lines.length > MAX_LINES) writeFileSync(logFile, lines.slice(-MAX_LINES).join('\n') + '\n');
  console.log(`${step} ${status}`);
}

async function ping() {
  const { url, key } = readEnv();
  if (!url || !key) { log('config', 'missing-env'); return false; }
  // 새 publishable 키(sb_publishable_)는 JWT 가 아니므로 apikey 헤더만 보낸다. legacy anon JWT 면 Authorization 도 함께.
  const headers = key.startsWith('sb_') ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };
  const call = async (step, path, init) => {
    try {
      const res = await fetch(`${url}${path}`, { ...init, headers: { ...headers, ...init?.headers }, signal: AbortSignal.timeout(15000) });
      log(step, String(res.status));
      return res.ok;
    } catch { log(step, 'network-error'); return false; }
  };
  if (await call('rpc/keepalive_ping', '/rest/v1/rpc/keepalive_ping', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })) return true;
  return call('fallback/care_spaces', '/rest/v1/care_spaces?select=id&limit=1', { method: 'GET' });
}

function alive(pid) { try { process.kill(pid, 0); return true; } catch { return false; } }

async function loop() {
  mkdirSync(logDir, { recursive: true });
  if (existsSync(pidFile)) {
    const pid = Number(readFileSync(pidFile, 'utf8'));
    if (pid && alive(pid)) { console.log(`already running (pid ${pid})`); return; }
  }
  writeFileSync(pidFile, String(process.pid));
  const cleanup = () => { try { unlinkSync(pidFile); } catch {} process.exit(0); };
  process.on('SIGTERM', cleanup); process.on('SIGINT', cleanup);
  for (;;) {
    await ping();
    await new Promise((r) => setTimeout(r, INTERVAL_MS));
  }
}

if (process.argv.includes('--loop')) await loop();
else process.exitCode = (await ping()) ? 0 : 1;
