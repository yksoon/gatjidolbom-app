import React from 'react';
import { ScrollView, Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { Screen } from '@/components/ui';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

describe('Screen scrollToTopKey', () => {
  it('키가 바뀔 때만 맨 위로 스크롤한다(첫 null 은 무시)', async () => {
    const spy = jest.spyOn(ScrollView.prototype as never as { scrollTo: () => void }, 'scrollTo').mockImplementation(() => undefined);
    const ui = (k: number | null) => <Screen scrollToTopKey={k}><Text>x</Text></Screen>;
    const r = await render(ui(null));
    expect(spy).not.toHaveBeenCalled();
    await r.rerender(ui(1));
    expect(spy).toHaveBeenCalledWith({ y: 0, animated: false });
    const n = spy.mock.calls.length;
    await r.rerender(ui(1));
    expect(spy.mock.calls.length).toBe(n);
    await r.rerender(ui(2));
    expect(spy.mock.calls.length).toBe(n + 1);
    spy.mockRestore();
  });
});
