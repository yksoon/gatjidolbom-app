import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { LanguageCard } from '@/components/LanguageCard';
import { LANGUAGE_KEY, useLanguageStore } from '@/i18n/languagePref';

afterEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  useLanguageStore.setState({ pref: 'system', hydrated: false });
});

describe('LanguageCard', () => {
  it('언어 칩 5개(기기 설정 + 4개 언어) 렌더', async () => {
    const { getByTestId } = await render(<LanguageCard />);
    for (const id of ['system', 'ko', 'en', 'ja', 'es']) {
      expect(getByTestId(`language-${id}`)).toBeTruthy();
    }
  });

  it('언어 칩을 누르면 setPref 호출 후 스토어·저장소가 갱신', async () => {
    const setPref = jest.spyOn(useLanguageStore.getState(), 'setPref');
    const { getByTestId } = await render(<LanguageCard />);
    fireEvent.press(getByTestId('language-ja'));
    expect(setPref).toHaveBeenCalledWith('ja');
    await waitFor(() => expect(useLanguageStore.getState().pref).toBe('ja'));
    expect(await AsyncStorage.getItem(LANGUAGE_KEY)).toBe('ja');
  });

  it('기기 설정 칩을 누르면 저장값을 지운다', async () => {
    await AsyncStorage.setItem(LANGUAGE_KEY, 'en');
    useLanguageStore.setState({ pref: 'en' });
    const { getByTestId } = await render(<LanguageCard />);
    fireEvent.press(getByTestId('language-system'));
    await waitFor(() => expect(useLanguageStore.getState().pref).toBe('system'));
    expect(await AsyncStorage.getItem(LANGUAGE_KEY)).toBeNull();
  });

  it('현재 선택된 칩만 accessibilityState.selected=true', async () => {
    useLanguageStore.setState({ pref: 'es' });
    const { getByTestId } = await render(<LanguageCard />);
    expect(getByTestId('language-es').props.accessibilityState).toMatchObject({ selected: true });
    expect(getByTestId('language-ko').props.accessibilityState).toMatchObject({ selected: false });
    expect(getByTestId('language-system').props.accessibilityState).toMatchObject({ selected: false });
  });
});
