import React from 'react';
import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { UpdateNoticeCard } from '@/components/UpdateNoticeCard';
import { APP_STORE_URL, loadNoticeState, shouldShowUpdateNotice } from '@/lib/updateNotice';

const base = { os: 'ios', appVersion: '1.0.6', dismissedOn: null as string | null, today: '2026-12-21' };

afterEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

describe('shouldShowUpdateNotice', () => {
  it('ios + 1.0.6 + 미닫음 → true', () => {
    expect(shouldShowUpdateNotice(base)).toBe(true);
  });
  it('android·web → false', () => {
    expect(shouldShowUpdateNotice({ ...base, os: 'android' })).toBe(false);
    expect(shouldShowUpdateNotice({ ...base, os: 'web' })).toBe(false);
  });
  it('1.1.0·버전 null → false', () => {
    expect(shouldShowUpdateNotice({ ...base, appVersion: '1.1.0' })).toBe(false);
    expect(shouldShowUpdateNotice({ ...base, appVersion: null })).toBe(false);
  });
  it('오늘 닫음 → false, 어제 닫음 → true', () => {
    expect(shouldShowUpdateNotice({ ...base, dismissedOn: '2026-12-21' })).toBe(false);
    expect(shouldShowUpdateNotice({ ...base, dismissedOn: '2026-12-20' })).toBe(true);
  });
  it('저장 오류 시 표시하지 않는다', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('x'));
    const s = await loadNoticeState();
    expect(s.ok).toBe(false);
  });
});

describe('UpdateNoticeCard', () => {
  function Host() {
    const [open, setOpen] = React.useState(true);
    return open ? <UpdateNoticeCard onOpen={() => void Linking.openURL(APP_STORE_URL)} onLater={() => setOpen(false)} /> : null;
  }
  it("'나중에'를 누르면 사라진다", async () => {
    const { getByTestId, queryByTestId } = await render(<Host />);
    expect(getByTestId('update-notice')).toBeTruthy();
    fireEvent.press(getByTestId('update-notice-later'));
    await waitFor(() => expect(queryByTestId('update-notice')).toBeNull());
  });
  it("'업데이트하러 가기'는 스토어 URL을 연다", async () => {
    const spy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const { getByTestId } = await render(<Host />);
    fireEvent.press(getByTestId('update-notice-open'));
    expect(spy).toHaveBeenCalledWith(APP_STORE_URL);
  });
});
