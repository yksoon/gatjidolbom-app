// dist/ 정적 서버 (SPA fallback). 기본 0.0.0.0:8081 (claude-dev 컨테이너가 공개한 유일한 포트).
// 사용: npm run build:web && npm run preview:web
import { createServer } from 'node:http';
import { writeFileSync, unlinkSync, createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const PORT = Number(process.env.PORT || 8081);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = resolve(process.env.DIST || 'dist');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.ico': 'image/x-icon', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.map': 'application/json',
};
const BLOCKED = new Set([1984, 5000, 5001, 8123, 8443, 8554, 8555, 8581]);
if (BLOCKED.has(PORT)) {
  console.error(`port ${PORT} is reserved`);
  process.exit(1);
}

createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = normalize(join(ROOT, url));
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) file = join(ROOT, 'index.html'); // SPA fallback
  // index.html(및 SPA fallback)은 항상 최신 번들 해시를 가리키도록 no-cache, 해시가 붙은 정적 자산은 장기 캐시
  const isHtml = extname(file) === '.html';
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
    'Cache-Control': isHtml ? 'no-cache, no-store, must-revalidate' : 'public, max-age=31536000, immutable',
  });
  createReadStream(file).pipe(res);
}).listen(PORT, HOST, () => {
  writeFileSync('/tmp/gatjidolbom-preview.pid', String(process.pid));
  console.log(`gatjidolbom preview on http://${HOST}:${PORT} (dist=${ROOT})`);
});
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    try { unlinkSync('/tmp/gatjidolbom-preview.pid'); } catch { /* ignore */ }
    process.exit(0);
  });
}
