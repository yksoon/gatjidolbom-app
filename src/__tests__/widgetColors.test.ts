import colors from '../../modules/gatjidolbom-widget/widget-colors.json';
import { darkColors, lightColors } from '@/theme/palettes';

describe('위젯 색은 앱 팔레트와 일치', () => {
  const keys = ['card', 'border', 'text', 'textSoft', 'primary', 'onPrimary', 'accentSoft', 'accentText'] as const;
  test.each(keys)('%s', (k) => {
    expect(colors.light[k]).toBe(lightColors[k]);
    expect(colors.dark[k]).toBe(darkColors[k]);
  });
  test('빨강 계열 경고색을 쓰지 않는다', () => {
    const all = [...Object.values(colors.light), ...Object.values(colors.dark)];
    for (const c of all) {
      const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
      expect(r > 180 && g < 90 && b < 90).toBe(false);
    }
  });
});
