import React from 'react';
import { Text } from 'react-native';
import { fireEvent, screen, act } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import TabsLayout from '../app/(tabs)/_layout';

let mockInsets = { top: 0, bottom: 0, left: 0, right: 62 };
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => mockInsets };
});
let mockW = 951;
let mockH = 669;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockW, height: mockH, scale: 1, fontScale: 1 }),
}));

const page = (name: string) => function Page() { return <Text testID={`screen-${name}`}>{name}</Text>; };
const routes = {
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': page('index'),
  '(tabs)/calendar': page('calendar'),
  '(tabs)/contribution': page('contribution'),
  '(tabs)/settings': page('settings'),
};

describe('(tabs)/_layout 실제 렌더', () => {
  it('rail 상태: tab-rail 이 보이고 4개 탭을 눌러 화면이 바뀐다', async () => {
    mockW = 951; mockH = 669; mockInsets = { top: 0, bottom: 0, left: 0, right: 62 };
    await renderRouter(routes, { initialUrl: '/' });
    expect(await screen.findByTestId('tab-rail')).toBeTruthy();
    expect(screen.getByTestId('screen-index')).toBeTruthy();
    for (const name of ['calendar', 'contribution', 'settings', 'index']) {
      await act(async () => { fireEvent.press(screen.getByTestId(`rail-tab-${name}`)); });
      expect(await screen.findByTestId(`screen-${name}`)).toBeTruthy();
      expect(screen.getByTestId(`rail-tab-${name}`).props.accessibilityState.selected).toBe(true);
    }
    // 이미 선택된 탭 재탭은 오류 없이 유지
    await act(async () => { fireEvent.press(screen.getByTestId('rail-tab-index')); });
    expect(screen.getByTestId('screen-index')).toBeTruthy();
  });

  it('rail 아님(일반 폰): tab-rail 없음', async () => {
    mockW = 440; mockH = 956; mockInsets = { top: 59, bottom: 34, left: 0, right: 0 };
    await renderRouter(routes, { initialUrl: '/' });
    expect(await screen.findByTestId('screen-index')).toBeTruthy();
    expect(screen.queryByTestId('tab-rail')).toBeNull();
  });
});
