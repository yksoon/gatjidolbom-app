// 라이트/다크 팔레트 견본 PNG. 사용: node scripts/render-theme-mock.mjs [출력경로...]
// 색은 src/theme/palettes.ts 에서 읽는다(복제하지 않음).
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(root, 'src/theme/palettes.ts'), 'utf8');
const grab = (name) => {
  const body = src.match(new RegExp(`export const ${name}: Palette = \\{([\\s\\S]*?)\\n\\};`))[1];
  return Object.fromEntries([...body.matchAll(/(\w+): '([^']+)'/g)].map((m) => [m[1], m[2]]));
};
const FONT_DIR = process.env.FONT_DIR || '/tmp/claude-0/-projects/280636e6-7fbd-5201-91a0-76d395c004d2/scratchpad/font';
const fontFiles = ['Regular', 'Medium', 'Bold'].map((w) => path.join(FONT_DIR, `NotoSansCJKkr-${w}.otf`));

const W = 520;
const panel = (c, x, label, dark) => {
  const sh = dark ? '' : `filter="url(#s)"`;
  const cell = (i, d, on) =>
    `<rect x="${x + 36 + i * 63}" y="470" width="57" height="64" rx="16" fill="${on ? c.primary : c.bg}"/>` +
    `<text x="${x + 36 + i * 63 + 28.5}" y="492" text-anchor="middle" font-size="12" font-weight="700" fill="${on ? c.onPrimary : c.textSoft}">${'월화수목금토일'[i]}</text>` +
    `<text x="${x + 36 + i * 63 + 28.5}" y="518" text-anchor="middle" font-size="17" font-weight="700" fill="${on ? c.onPrimary : c.text}">${d}</text>`;
  const sw = ['bg', 'card', 'cardWarm', 'sand', 'sageSoft', 'coralSoft', 'primary', 'coral', 'pastelA', 'pastelB'];
  return `
  <rect x="${x}" y="0" width="${W}" height="1000" fill="${c.bg}"/>
  <text x="${x + 28}" y="52" font-size="26" font-weight="700" fill="${c.text}">${label}</text>
  <text x="${x + 28}" y="82" font-size="14" fill="${c.textSoft}">오늘 탭 · 캘린더 · 버튼</text>
  <rect x="${x + 28}" y="108" width="${W - 56}" height="8" rx="4" fill="${c.sand}"/><rect x="${x + 28}" y="108" width="180" height="8" rx="4" fill="${c.primary}"/>
  <text x="${x + 28}" y="140" font-size="12" font-weight="500" fill="${c.textSoft}">오늘 1/3 · 33%</text>
  <!-- 체크인 카드 (다음 순서) -->
  <rect x="${x + 28}" y="164" width="${W - 56}" height="116" rx="22" fill="${c.card}" stroke="${c.primary}" stroke-width="2" ${dark ? '' : 'filter="url(#s)"'}/>
  <text x="${x + 50}" y="200" font-size="15" font-weight="700" fill="${c.primary}">20:30</text>
  <rect x="${x + 98}" y="184" width="86" height="24" rx="12" fill="${c.primary}"/><text x="${x + 141}" y="201" text-anchor="middle" font-size="12" font-weight="700" fill="${c.onPrimary}">다음 순서</text>
  <text x="${x + 50}" y="240" font-size="18" font-weight="700" fill="${c.text}">저녁 이유식</text>
  <text x="${x + 50}" y="264" font-size="13" font-weight="500" fill="${c.textSoft}">메모 추가</text>
  <rect x="${x + W - 28 - 22 - 108}" y="204" width="108" height="48" rx="24" fill="${c.primary}"/><text x="${x + W - 28 - 22 - 54}" y="234" text-anchor="middle" font-size="15" font-weight="700" fill="${c.onPrimary}">체크인</text>
  <!-- 완료 카드 -->
  <rect x="${x + 28}" y="296" width="${W - 56}" height="86" rx="16" fill="${c.sageSoft}"/>
  <circle cx="${x + 58}" cy="326" r="12" fill="${c.sage}"/>
  <text x="${x + 82}" y="326" font-size="15" font-weight="700" fill="${c.text}">새벽 수유</text>
  <text x="${x + 82}" y="347" font-size="12" fill="${c.textSoft}">아빠 · 03:12 완료</text>
  <rect x="${x + 82}" y="354" width="86" height="22" rx="11" fill="${c.card}" stroke="${c.border}"/><text x="${x + 125}" y="369" text-anchor="middle" font-size="11" font-weight="700" fill="${c.coralDark}">고마워</text>
  <!-- 캘린더 카드 -->
  <rect x="${x + 28}" y="404" width="${W - 56}" height="146" rx="22" fill="${c.card}" stroke="${c.border}" ${sh}/>
  <text x="${x + 50}" y="440" font-size="15" font-weight="700" fill="${c.text}">우리 가족 캘린더</text>
  ${[0, 1, 2, 3, 4, 5, 6].map((i) => cell(i, 8 + i, i === 2)).join('')}
  <!-- 버튼 -->
  <rect x="${x + 28}" y="574" width="${W - 56}" height="48" rx="16" fill="${c.primary}"/><text x="${x + W / 2}" y="604" text-anchor="middle" font-size="15" font-weight="700" fill="${c.onPrimary}">새 일정</text>
  <rect x="${x + 28}" y="634" width="${(W - 68) / 2}" height="48" rx="16" fill="none" stroke="${c.border}"/><text x="${x + 28 + (W - 68) / 4}" y="664" text-anchor="middle" font-size="15" font-weight="700" fill="${c.primary}">로그아웃</text>
  <rect x="${x + 40 + (W - 68) / 2}" y="634" width="${(W - 68) / 2}" height="48" rx="16" fill="${c.coralDark}"/><text x="${x + 40 + (W - 68) / 2 + (W - 68) / 4}" y="664" text-anchor="middle" font-size="15" font-weight="700" fill="${c.onCoral}">탈퇴하기</text>
  <!-- 기여도 게이지 (승패 없는 분담 비율) -->
  <rect x="${x + 28}" y="706" width="${W - 56}" height="104" rx="22" fill="${c.card}" stroke="${c.border}" ${sh}/>
  <text x="${x + 50}" y="738" font-size="14" font-weight="700" fill="${c.text}">엄마</text><text x="${x + W - 50}" y="738" text-anchor="end" font-size="14" font-weight="700" fill="${c.text}">아빠</text>
  <clipPath id="g${x}"><rect x="${x + 50}" y="752" width="${W - 100}" height="36" rx="18"/></clipPath>
  <g clip-path="url(#g${x})"><rect x="${x + 50}" y="752" width="${(W - 100) * 0.54}" height="36" fill="${c.pastelA}"/><rect x="${x + 50 + (W - 100) * 0.54}" y="752" width="${(W - 100) * 0.46}" height="36" fill="${c.pastelB}"/></g>
  <text x="${x + 50 + (W - 100) * 0.27}" y="777" text-anchor="middle" font-size="15" font-weight="700" fill="${c.onPastel}">54%</text>
  <text x="${x + 50 + (W - 100) * 0.77}" y="777" text-anchor="middle" font-size="15" font-weight="700" fill="${c.onPastel}">46%</text>
  <!-- 색 견본 -->
  ${sw.map((k, i) => `<rect x="${x + 28 + i * 46}" y="840" width="40" height="40" rx="10" fill="${c[k]}" stroke="${c.border}"/>`).join('')}
  <text x="${x + 28}" y="910" font-size="12" fill="${c.textSoft}">bg card cardWarm sand sageSoft coralSoft primary coral pastelA pastelB</text>
  <text x="${x + 28}" y="934" font-size="12" fill="${c.warmGray}">warmGray · border ${c.border} · text ${c.text}</text>`;
};

const svg = (L, D) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2 + 8}" height="1000" font-family="Noto Sans CJK KR">
<defs><filter id="s" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#3A3630" flood-opacity="0.08"/></filter></defs>
<rect width="100%" height="100%" fill="#888"/>
${panel(L, 0, '라이트', false)}${panel(D, W + 8, '다크 (따뜻한 차콜)', true)}</svg>`;

const png = new Resvg(svg(grab('lightColors'), grab('darkColors')), { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Noto Sans CJK KR' } }).render().asPng();
const outs = process.argv.slice(2);
for (const o of outs.length ? outs : ['dist/mock/dark-mode.png']) {
  const out = path.resolve(root, o);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, png);
  console.log(out, png.length);
}
