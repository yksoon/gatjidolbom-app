import React from 'react';
import { Text } from 'react-native';
import { render, screen, within } from '@testing-library/react-native';
import { layoutModeFor } from '@/theme/layout';
import { Screen } from '@/components/ui';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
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

describe('layoutModeFor', () => {
  it.each([
    [440, 956, false, false],
    [375, 667, false, false],
    [466, 678, false, true],
    [678, 466, false, true],
    [669, 951, false, true],
    [951, 669, true, true],
    [1024, 768, true, true],
    [900, 900, false, true],
  ])('%ix%i -> split=%s allowRotate=%s', (w, h, split, allowRotate) => {
    expect(layoutModeFor(w, h)).toEqual({ split, allowRotate });
  });
});

describe('Screen 분할', () => {
  it('951x669: 좌/우 열이 있고 배너는 열 밖에 1개', async () => {
    mockW = 951; mockH = 669;
    await render(<Screen banner aside={<Text>왼쪽</Text>}><Text>오른쪽</Text></Screen>);
    const left = screen.getByTestId('split-left');
    const right = screen.getByTestId('split-right');
    expect(left).toBeTruthy();
    expect(right).toBeTruthy();
    expect(screen.getAllByTestId('banner')).toHaveLength(1);
    expect(within(left).queryByTestId('banner')).toBeNull();
    expect(within(right).queryByTestId('banner')).toBeNull();
  });

  it('669x951: 단일 열, aside 가 먼저', async () => {
    mockW = 669; mockH = 951;
    await render(<Screen banner aside={<Text>왼쪽</Text>}><Text>오른쪽</Text></Screen>);
    expect(screen.queryByTestId('split-left')).toBeNull();
    const texts = screen.getAllByText(/왼쪽|오른쪽/).map((n) => n.props.children);
    expect(texts).toEqual(['왼쪽', '오른쪽']);
    expect(screen.getAllByTestId('banner')).toHaveLength(1);
  });
});
