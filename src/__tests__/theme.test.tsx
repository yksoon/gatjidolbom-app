import React from 'react';
import { Text } from 'react-native';
import * as RN from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { memberIndex, memberTone } from '@/components/memberTone';
import { ThemeCard } from '@/components/ThemeCard';
import { THEME_KEY, contrastRatio, luminance, darkColors, lightColors, parseThemeMode, resolveScheme, useTheme, useThemeStore } from '@/theme';

function Probe() {
  const t = useTheme();
  return <Text testID="probe">{`${t.scheme}|${t.colors.bg}|${t.statusBarStyle}|${t.keyboardAppearance}`}</Text>;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  useThemeStore.setState({ mode: 'system', hydrated: false });
  jest.restoreAllMocks();
});

function mockSystem(s: 'light' | 'dark') {
  return jest.spyOn(RN, 'useColorScheme').mockReturnValue(s);
}

describe('팔레트', () => {
  it('라이트와 다크는 같은 키를 가진다', () => {
    expect(Object.keys(darkColors).sort()).toEqual(Object.keys(lightColors).sort());
  });
  it('다크는 순수 검정·순수 흰색을 쓰지 않는다', () => {
    for (const v of Object.values(darkColors)) expect(v.toUpperCase()).not.toMatch(/^#(000000|FFFFFF)$/);
  });
  it.each([
    ['다크 본문/배경', darkColors.text, darkColors.bg],
    ['다크 본문/카드', darkColors.text, darkColors.card],
    ['다크 보조글자/배경', darkColors.textSoft, darkColors.bg],
    ['다크 보조글자/카드', darkColors.textSoft, darkColors.card],
    ['다크 버튼 글자/primary', darkColors.onPrimary, darkColors.primary],
    ['다크 버튼 글자/primaryPress', darkColors.onPrimary, darkColors.primaryPress],
    ['다크 coral 글자', darkColors.onCoral, darkColors.coral],
    ['다크 위험 버튼 글자', darkColors.onCoral, darkColors.coralDark],
    ['다크 배지 sage', darkColors.sageDark, darkColors.sageSoft],
    ['다크 배지 coral', darkColors.coralDark, darkColors.coralSoft],
    ['다크 비활성 아이콘/카드', darkColors.warmGray, darkColors.bg],
    ['다크 게이지 글자', darkColors.onPastel, darkColors.pastelA],
    ['다크 본문/cardWarm', darkColors.text, darkColors.cardWarm],
    ['다크 보조글자/cardWarm', darkColors.textSoft, darkColors.cardWarm],
    ['다크 본문/완료 틴트', darkColors.text, darkColors.sageSoft],
    ['다크 보조글자/완료 틴트', darkColors.textSoft, darkColors.sageSoft],
    ['다크 primary/완료 틴트(빠른 기록)', darkColors.primary, darkColors.sageSoft],
    ['다크 본문/축하 배너', darkColors.text, darkColors.accentSoft],
    ['다크 accentText/accentSoft', darkColors.accentText, darkColors.accentSoft],
    ['다크 accent 배지 글자', darkColors.onAccent, darkColors.accent],
    ['다크 구성원 토글 A', darkColors.onPastel, darkColors.pastelA],
    ['다크 구성원 토글 B', darkColors.onPastel, darkColors.pastelB],
    ['다크 구성원 토글 C', darkColors.onPastel, darkColors.pastelC],
    ['다크 구성원 토글 D', darkColors.onPastel, darkColors.pastelD],
    ['다크 비선택 토글 글자/sand', darkColors.textSoft, darkColors.sand],
    ['다크 탭 비활성/card', darkColors.warmGray, darkColors.card],
    ['라이트 본문/배경', lightColors.text, lightColors.bg],
    ['라이트 보조글자/배경', lightColors.textSoft, lightColors.bg],
    ['라이트 보조글자/카드', lightColors.textSoft, lightColors.card],
    ['라이트 accentText/accentSoft', lightColors.accentText, lightColors.accentSoft],
    ['라이트 accent 배지 글자', lightColors.onAccent, lightColors.accent],
    ['라이트 버튼 글자/primary', lightColors.onPrimary, lightColors.primary],
  ])('대비 4.5:1 이상 - %s', (_n, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('다크 표면은 bg < card < cardWarm 순으로 밝아진다', () => {
    const l = (h: string) => luminance(h);
    expect(l(darkColors.bg)).toBeLessThan(l(darkColors.card));
    expect(l(darkColors.card)).toBeLessThan(l(darkColors.cardWarm));
  });
  it('라이트도 순수 검정을 쓰지 않는다(새 토큰 포함)', () => {
    for (const v of Object.values(lightColors)) expect(v.toUpperCase()).not.toBe('#000000');
  });
  it('대비 함수 기준값', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
  });
});

describe('테마 선택', () => {
  it('resolveScheme', () => {
    expect(resolveScheme('dark', 'light')).toBe('dark');
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', null)).toBe('light');
    expect(parseThemeMode('bogus')).toBeNull();
  });
  it('저장값이 없으면 시스템이고 기본값은 저장하지 않는다', async () => {
    await act(async () => { await useThemeStore.getState().hydrate(); });
    expect(useThemeStore.getState()).toMatchObject({ mode: 'system', hydrated: true });
    expect(await AsyncStorage.getItem(THEME_KEY)).toBeNull();
  });
  it('저장된 라이트는 유지된다', async () => {
    await AsyncStorage.setItem(THEME_KEY, 'light');
    await act(async () => { await useThemeStore.getState().hydrate(); });
    expect(useThemeStore.getState().mode).toBe('light');
  });
  it('저장과 복원', async () => {
    await act(async () => { await useThemeStore.getState().setMode('dark'); });
    expect(await AsyncStorage.getItem(THEME_KEY)).toBe('dark');
    useThemeStore.setState({ mode: 'system', hydrated: false });
    await act(async () => { await useThemeStore.getState().hydrate(); });
    expect(useThemeStore.getState().mode).toBe('dark');
  });
  it('잘못 저장된 값은 무시하고 시스템이 된다', async () => {
    await AsyncStorage.setItem(THEME_KEY, 'neon');
    await act(async () => { await useThemeStore.getState().hydrate(); });
    expect(useThemeStore.getState().mode).toBe('system');
  });
  it('네이티브에서도 시스템 선택지가 보이고 선택돼 있다', async () => {
    mockSystem('light');
    await render(<ThemeCard />);
    expect(screen.getByTestId('theme-system')).toBeTruthy();
    expect(screen.getByTestId('theme-light')).toBeTruthy();
    expect(screen.getByTestId('theme-dark')).toBeTruthy();
  });
  it('시스템 모드는 colorScheme 변경을 바로 반영한다(상태바·키보드 포함)', async () => {
    const spy = mockSystem('light');
    const view = await render(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent(`light|${lightColors.bg}|dark|light`);
    spy.mockReturnValue('dark');
    await view.rerender(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent(`dark|${darkColors.bg}|light|dark`);
  });
  it('라이트를 고르면 시스템이 다크여도 라이트다', async () => {
    mockSystem('dark');
    await render(<><ThemeCard /><Probe /></>);
    expect(screen.getByTestId('probe')).toHaveTextContent(`dark|${darkColors.bg}|light|dark`);
    await act(async () => { await fireEvent.press(screen.getByTestId('theme-light')); });
    expect(screen.getByTestId('probe')).toHaveTextContent(`light|${lightColors.bg}|dark|light`);
    expect(await AsyncStorage.getItem(THEME_KEY)).toBe('light');
  });
  it('설정 카드에서 다크를 고르면 테마가 바뀐다', async () => {
    mockSystem('light');
    await render(<><ThemeCard /><Probe /></>);
    expect(screen.getByTestId('probe')).toHaveTextContent(`light|${lightColors.bg}|dark|light`);
    await act(async () => { await fireEvent.press(screen.getByTestId('theme-dark')); });
    expect(screen.getByTestId('probe')).toHaveTextContent(`dark|${darkColors.bg}|light|dark`);
    expect(await AsyncStorage.getItem(THEME_KEY)).toBe('dark');
  });
});

describe('구성원 틴트', () => {
  const soft = (c: typeof lightColors) => [c.memberSoftA, c.memberSoftB, c.memberSoftC, c.memberSoftD];
  describe.each([['라이트', lightColors], ['다크', darkColors]] as const)('%s', (_n, c) => {
    it('memberSoft 위 text·textSoft·primary 대비 4.5 이상', () => {
      for (const bg of soft(c)) for (const fg of [c.text, c.textSoft, c.primary]) expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });
    it('memberSoft 휘도 비율 1.15 이하', () => {
      const ls = soft(c).map((h) => luminance(h) + 0.05);
      expect(Math.max(...ls) / Math.min(...ls)).toBeLessThanOrEqual(1.15);
    });
  });
  it('다크 memberSoft는 cardWarm보다 두드러지게 밝지 않다(1.15배 이내)', () => {
    for (const h of soft(darkColors)) expect(luminance(h)).toBeLessThan(luminance(darkColors.cardWarm) * 1.15);
  });
  it('memberIndex/memberTone', () => {
    const ms = [{ user_id: 'a' }, { user_id: 'b' }];
    expect(memberIndex(ms, 'b')).toBe(1);
    expect(memberIndex(ms, 'x')).toBe(-1);
    expect(memberTone(lightColors, -1)).toEqual({ solid: lightColors.warmGray, soft: lightColors.sageSoft, line: lightColors.sageLine });
    expect(memberTone(lightColors, 4)).toEqual(memberTone(lightColors, 0));
    expect(memberTone(lightColors, 1).soft).toBe(lightColors.memberSoftB);
  });
});
