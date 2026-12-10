import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Screen } from '@/components/ui';
import { TabRail } from '@/components/TabRail';
import { InRailContext } from '@/hooks/railContext';

let mockInsets = { top: 0, bottom: 0, left: 0, right: 62 };
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => mockInsets,
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/components/BannerAdSlot', () => {
  const { Text: T } = jest.requireActual('react-native');
  return { BannerAdSlot: () => <T testID="banner">banner</T> };
});
let mockW = 951;
let mockH = 669;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockW, height: mockH, scale: 1, fontScale: 1 }),
}));

const routes = ['index', 'calendar', 'contribution', 'settings'].map((name) => ({ key: name, name }));
const descriptors = Object.fromEntries(routes.map((r) => [r.key, { options: { title: r.name } }]));
const emitter = { emit: jest.fn(() => ({ defaultPrevented: false })) };
const navigateToTab = jest.fn();

describe('탭 레일', () => {
  it('좁은 레일(466x678): 아래 정렬 + 아래 여백 >= 56', async () => {
    mockW = 466; mockH = 678; mockInsets = { top: 0, bottom: 0, left: 0, right: 62 };
    await render(<TabRail state={{ index: 0, routes }} descriptors={descriptors} emitter={emitter} navigateToTab={navigateToTab} />);
    const st = StyleSheet.flatten(screen.getByTestId('tab-rail').props.style);
    expect(st.justifyContent).toBe('flex-end');
    expect(st.paddingBottom).toBe(56);
    expect(st.paddingTop).toBeUndefined();
  });

  it('분할 레일(951x669): 위 정렬(상단 예약)', async () => {
    mockW = 951; mockH = 669; mockInsets = { top: 0, bottom: 0, left: 0, right: 62 };
    await render(<TabRail state={{ index: 0, routes }} descriptors={descriptors} emitter={emitter} navigateToTab={navigateToTab} />);
    const st = StyleSheet.flatten(screen.getByTestId('tab-rail').props.style);
    expect(st.paddingTop).toBe(120);
    expect(st.justifyContent).toBeUndefined();
  });

  it('TabRail: 4개 탭, 선택 상태, 레일 testID', async () => {
    await render(<TabRail state={{ index: 1, routes }} descriptors={descriptors} emitter={emitter} navigateToTab={navigateToTab} />);
    expect(screen.getByTestId('tab-rail')).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getByTestId('rail-tab-calendar').props.accessibilityState.selected).toBe(true);
  });

  it('TabRail: 탭 누르면 tabPress emit 후 이동, 선택된 탭 재탭은 emit만', async () => {
    await render(<TabRail state={{ index: 1, routes }} descriptors={descriptors} emitter={emitter} navigateToTab={navigateToTab} />);
    await fireEvent.press(screen.getByTestId('rail-tab-settings'));
    expect(emitter.emit).toHaveBeenCalledWith({ type: 'tabPress', target: 'settings', canPreventDefault: true });
    expect(navigateToTab).toHaveBeenCalledWith('settings');
    navigateToTab.mockClear();
    await fireEvent.press(screen.getByTestId('rail-tab-calendar'));
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it('951x669 + Duo insets: 분할 좌/우, 배너 1개는 열 밖', async () => {
    mockW = 951; mockH = 669; mockInsets = { top: 0, bottom: 0, left: 0, right: 62 };
    await render(
      <InRailContext.Provider value>
        <Screen banner aside={<Text>왼쪽</Text>}><Text>오른쪽</Text></Screen>
      </InRailContext.Provider>,
    );
    expect(screen.getAllByTestId('banner')).toHaveLength(1);
    expect(within(screen.getByTestId('split-left')).queryByTestId('banner')).toBeNull();
    expect(within(screen.getByTestId('split-right')).queryByTestId('banner')).toBeNull();
    expect(screen.queryByTestId('tab-rail')).toBeNull();
  });

  it('440x956 일반 폰: 레일 없음(현행 하단 탭 경로), 단일 열', async () => {
    mockW = 440; mockH = 956; mockInsets = { top: 59, bottom: 34, left: 0, right: 0 };
    await render(<Screen banner aside={<Text>왼쪽</Text>}><Text>오른쪽</Text></Screen>);
    expect(screen.queryByTestId('split-left')).toBeNull();
    expect(screen.queryByTestId('tab-rail')).toBeNull();
  });
});
