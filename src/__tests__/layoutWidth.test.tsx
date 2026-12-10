import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { CONTENT_MAX_WIDTH } from '@/theme/layout';
import { Screen } from '@/components/ui';
import WelcomeScreen from '@/app/welcome';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

let mockWidth = 400;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 800, scale: 1, fontScale: 1 }),
}));

describe('레이아웃 폭', () => {
  it('CONTENT_MAX_WIDTH 는 640', () => {
    expect(CONTENT_MAX_WIDTH).toBe(640);
  });

  it('Screen 콘텐츠 maxWidth 는 CONTENT_MAX_WIDTH', async () => {
    await render(<Screen scroll={false}><></></Screen>);
    const json = JSON.stringify(screen.toJSON());
    expect(json).toContain(`"maxWidth":${CONTENT_MAX_WIDTH}`);
  });

  it('웰컴: 폭이 바뀌면 현재 페이지 위치(page*width)로 즉시 스크롤한다', async () => {
    mockWidth = 400;
    const spy = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: (o: object) => void }, 'scrollTo').mockImplementation(() => {});
    const view = await render(<WelcomeScreen />);
    await act(async () => { await fireEvent.press(screen.getByTestId('welcome-next')); }); // page 1
    spy.mockClear();
    mockWidth = 669;
    await act(async () => { view.rerender(<WelcomeScreen />); });
    expect(spy).toHaveBeenCalledWith({ x: 669, animated: false });
    expect(StyleSheet.flatten(screen.getByTestId('welcome-slide-reaction').props.style).width).toBe(669);
    view.unmount();
    spy.mockRestore();
  });
});
