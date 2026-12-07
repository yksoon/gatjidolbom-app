import React from 'react';
import { Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeCard } from '@/components/ThemeCard';
import { THEME_KEY, contrastRatio, darkColors, lightColors, parseThemeMode, resolveScheme, useTheme, useThemeStore } from '@/theme';

function Probe() {
  const t = useTheme();
  return <Text testID="probe">{`${t.scheme}|${t.colors.bg}|${t.statusBarStyle}|${t.keyboardAppearance}`}</Text>;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  useThemeStore.setState({ mode: 'light', hydrated: false });
});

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
    ['라이트 본문/배경', lightColors.text, lightColors.bg],
    ['라이트 버튼 글자/primary', lightColors.onPrimary, lightColors.primary],
  ])('대비 4.5:1 이상 - %s', (_n, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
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
  it('기본값은 라이트(userInterfaceStyle=light 빌드)', async () => {
    await act(async () => { await useThemeStore.getState().hydrate(); });
    expect(useThemeStore.getState()).toMatchObject({ mode: 'light', hydrated: true });
  });
  it('저장과 복원', async () => {
    await act(async () => { await useThemeStore.getState().setMode('dark'); });
    expect(await AsyncStorage.getItem(THEME_KEY)).toBe('dark');
    useThemeStore.setState({ mode: 'light', hydrated: false });
    await act(async () => { await useThemeStore.getState().hydrate(); });
    expect(useThemeStore.getState().mode).toBe('dark');
  });
  it('잘못 저장된 값은 무시한다', async () => {
    await AsyncStorage.setItem(THEME_KEY, 'neon');
    await act(async () => { await useThemeStore.getState().hydrate(); });
    expect(useThemeStore.getState().mode).toBe('light');
  });
  it('설정 카드에서 다크를 고르면 테마가 바뀐다', async () => {
    await render(<><ThemeCard /><Probe /></>);
    expect(screen.getByTestId('probe')).toHaveTextContent(`light|${lightColors.bg}|dark|light`);
    await act(async () => { await fireEvent.press(screen.getByTestId('theme-dark')); });
    expect(screen.getByTestId('probe')).toHaveTextContent(`dark|${darkColors.bg}|light|dark`);
    expect(await AsyncStorage.getItem(THEME_KEY)).toBe('dark');
    await act(async () => { await fireEvent.press(screen.getByTestId('theme-light')); });
    expect(screen.getByTestId('probe')).toHaveTextContent(`light|${lightColors.bg}|dark|light`);
  });
  it('시스템 지원이 없는 네이티브 빌드에서는 시스템 선택지를 숨긴다', async () => {
    await render(<ThemeCard />);
    expect(screen.queryByTestId('theme-system')).toBeNull();
  });
});
