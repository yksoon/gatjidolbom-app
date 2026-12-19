import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { mapNativePath } from '@/lib/nativeIntent';
import NotFound from '@/app/+not-found';
import { useAuth } from '@/store/useAuth';
import { usePendingInvite } from '@/lib/pendingInvite';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

describe('mapNativePath 초대 링크', () => {
  beforeEach(() => usePendingInvite.getState().clear());
  it('gatjidolbom://invite?code= 는 코드 보관 후 / 로', () => {
    expect(mapNativePath('gatjidolbom://invite?code=c6xl-eflb', 'signedOut')).toBe('/');
    expect(usePendingInvite.getState().code).toBe('C6XLEFLB');
    expect(mapNativePath('gatjidolbom://invite?code=abcd2345', 'authed')).toBe('/');
    expect(usePendingInvite.getState().code).toBe('ABCD2345');
  });
  it('잘못된/없는 코드도 / 로, 보관하지 않음', () => {
    usePendingInvite.getState().clear();
    expect(mapNativePath('gatjidolbom://invite?code=%E0%A4%A', 'signedOut')).toBe('/');
    expect(mapNativePath('gatjidolbom://invite', 'signedOut')).toBe('/');
    expect(mapNativePath('gatjidolbom://invite?code=I0O1', 'signedOut')).toBe('/');
    expect(usePendingInvite.getState().code).toBeNull();
  });
});

describe('mapNativePath', () => {
  const cancel = 'gatjidolbom:///oauth?error_description=User%20denied%20access&error=access_denied';
  it('카카오 취소 URL: 로그아웃이면 /login, 로그인이면 /', () => {
    expect(mapNativePath(cancel, 'signedOut')).toBe('/login');
    expect(mapNativePath(cancel, 'loading')).toBe('/login');
    expect(mapNativePath(cancel, 'authed')).toBe('/');
    expect(mapNativePath('kakaoceb10cdb://oauth?code=1', 'signedOut')).toBe('/login');
  });
  it('정상 auth/callback 은 그대로 통과', () => {
    expect(mapNativePath('gatjidolbom://auth/callback?code=abc', 'signedOut')).toBe('gatjidolbom://auth/callback?code=abc');
    expect(mapNativePath('/auth/callback#access_token=x', 'signedOut')).toBe('/auth/callback#access_token=x');
  });
  it('일반 경로는 그대로', () => {
    expect(mapNativePath('/calendar', 'authed')).toBe('/calendar');
    expect(mapNativePath('/', 'authed')).toBe('/');
    expect(mapNativePath('/oauthx', 'authed')).toBe('/oauthx');
  });
});

describe('+not-found', () => {
  it('한국어 안내와 로그인/홈 버튼', async () => {
    useAuth.setState({ status: 'signedOut' });
    await render(<NotFound />);
    expect(screen.getByText('페이지를 찾을 수 없어요')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('notfound-home'));
    expect(router.replace).toHaveBeenCalledWith('/login');
    useAuth.setState({ status: 'authed' });
  });
});
