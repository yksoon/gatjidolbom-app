import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BG = '#FBF6EC';
const MONO = '#FFFFFF';

// 원본 SVG에서 배경 rect와 <g id="art"> 내용 분리
const svg = readFileSync(path.join(root, 'assets/brand/gatjidolbom-logo.svg'), 'utf8');
const art = svg.match(/<g id="art">([\s\S]*?)<\/g>\s*<\/svg>/)[1];
const wrap = (inner, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${bg ? `<rect width="1024" height="1024" fill="${bg}"/>` : ''}${inner}</svg>`;
// 안전영역(66%)에 맞춰 축소: 아트는 약 80% 영역 사용 -> 0.78배
const shrink = (inner) => `<g transform="translate(512 512) scale(0.74) translate(-512 -512)">${inner}</g>`;
const mono = (inner) =>
  shrink(inner).replace(/fill="#[0-9A-Fa-f]{6}"/g, `fill="${MONO}"`).replace(/stroke="#[0-9A-Fa-f]{6}"/g, `stroke="${MONO}"`).replace(/ opacity="[^"]*"/g, '');

const render = (s, size, out) => {
  const png = new Resvg(s, { fitTo: { mode: 'width', value: size } }).render().asPng();
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(path.join(root, out), png);
  console.log(out, size, png.length);
};

render(wrap(art, BG), 1024, 'assets/images/icon.png');
render(wrap(shrink(art), null), 1024, 'assets/images/android-icon-foreground.png');
render(wrap('', BG), 1024, 'assets/images/android-icon-background.png');
render(wrap(mono(art), null), 1024, 'assets/images/android-icon-monochrome.png');
render(wrap(art, null), 512, 'assets/images/splash-icon.png');
render(wrap(art, BG), 48, 'assets/images/favicon.png');
render(wrap(art, BG), 512, 'public/brand/gatjidolbom-icon-512.png');
render(wrap(art, BG), 1024, 'public/brand/gatjidolbom-icon-1024.png');
