import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { LocalMockRepository, type KeyValueStore } from '@/data/localMock';
import { setRepositoryForTest } from '@/data';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';
import LoginScreen from '@/app/login';
import SettingsScreen from '@/app/(tabs)/settings';
import { router } from 'expo-router';
import { i18n } from '@/i18n';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

function memStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}

describe('로그인 화면 노출 분기(해외 언어)', () => {
  afterEach(() => void i18n.changeLanguage('ko'));
  it('en 이면 Apple·Google·이메일만 보이고 카카오·네이버는 접힘 링크 안에 있다', async () => {
    await i18n.changeLanguage('en');
    await render(<LoginScreen />);
    expect(screen.getByTestId('login-apple')).toBeTruthy();
    expect(screen.getByTestId('login-google')).toBeTruthy();
    expect(screen.queryByTestId('login-kakao')).toBeNull();
    expect(screen.queryByTestId('login-naver')).toBeNull();
    expect(screen.getByText('Use email')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('more-providers-toggle'));
    expect(screen.getByTestId('login-kakao')).toBeTruthy();
    expect(screen.getByTestId('login-naver')).toBeTruthy();
  });
});

describe('로그인 화면 (Supabase/키 미설정)', () => {
  it('버튼 4종이 보이고, 눌러도 크래시 없이 안내가 뜬다', async () => {
    await render(<LoginScreen />);
    for (const id of ['apple', 'kakao', 'naver', 'google']) expect(screen.getByTestId(`login-${id}`)).toBeTruthy();
    expect(screen.getByText('Apple로 계속하기')).toBeTruthy();
    expect(screen.getByText('카카오로 계속하기')).toBeTruthy();
    expect(screen.getByText('네이버로 계속하기')).toBeTruthy();
    expect(screen.getByText('Google로 계속하기')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('login-kakao'));
    expect(screen.getByTestId('login-notice')).toBeTruthy();
    expect(screen.getByText(/아직 서버가 연결되지 않았어요/)).toBeTruthy();
  });
  it('데모 진입 버튼은 없고, 이메일은 작은 링크로 접혀 있다', async () => {
    await render(<LoginScreen />);
    expect(screen.queryByTestId('enter-demo')).toBeNull();
    expect(screen.queryByText(/데모/)).toBeNull();
    expect(screen.getByText('우리 가족의 돌봄을 함께 기록해요')).toBeTruthy();
    expect(screen.getByText('이메일로 계속하기')).toBeTruthy();
    expect(screen.queryByTestId('email-input')).toBeNull();
    await fireEvent.press(screen.getByTestId('email-toggle'));
    expect(screen.getByTestId('email-input')).toBeTruthy();
    expect(screen.getByText('이용약관')).toBeTruthy();
    expect(screen.getByText('개인정보처리방침')).toBeTruthy();
    expect(screen.getByTestId('link-terms').props.accessibilityRole).toBe('link');
    expect(screen.getByTestId('link-privacy').props.accessibilityRole).toBe('link');
  });
  it('키보드 관련 props: 이메일/비밀번호 입력', async () => {
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByTestId('email-toggle'));
    const em = screen.getByTestId('email-input');
    expect(em.props.keyboardType).toBe('email-address');
    expect(em.props.autoCapitalize).toBe('none');
    expect(em.props.textContentType).toBe('emailAddress');
    expect(em.props.returnKeyType).toBe('next');
    const pw = screen.getByTestId('password-input');
    expect(pw.props.secureTextEntry).toBe(true);
    expect(pw.props.textContentType).toBe('password');
    expect(pw.props.returnKeyType).toBe('done');
    await fireEvent.press(screen.getByTestId('email-signup'));
    expect(screen.getByTestId('password-input').props.textContentType).toBe('newPassword');
  });
});

describe('설정: 로그아웃/회원 탈퇴', () => {
  beforeEach(async () => {
    setRepositoryForTest(new LocalMockRepository(memStore()));
    await act(async () => { await useApp.getState().init(); });
    (router.replace as jest.Mock).mockClear();
  });

  it('회원 탈퇴는 2단계 확인 후 RPC 호출 -> /login', async () => {
    const deleteAccount = jest.fn().mockResolvedValue(undefined);
    useApp.setState({ repoKind: 'supabase' });
    useAuth.setState({ status: 'authed', hasSpace: true, email: 'me@test.dev', deleteAccount });
    await render(<SettingsScreen />);
    expect(screen.queryByTestId('exit-demo')).toBeNull();
    await fireEvent.press(screen.getByTestId('delete-account'));
    expect(deleteAccount).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('delete-next'));
    expect(deleteAccount).not.toHaveBeenCalled();
    await act(async () => { await fireEvent.press(screen.getByTestId('delete-final')); });
    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith('/login');
  });

  it('취소하면 호출하지 않는다', async () => {
    const deleteAccount = jest.fn();
    useApp.setState({ repoKind: 'supabase' });
    useAuth.setState({ status: 'authed', hasSpace: true, deleteAccount });
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('delete-account'));
    await fireEvent.press(screen.getByTestId('delete-cancel'));
    expect(screen.getByTestId('delete-account')).toBeTruthy();
    expect(deleteAccount).not.toHaveBeenCalled();
  });
});
