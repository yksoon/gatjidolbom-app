import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ShortcutNotice } from '@/components/ShortcutNotice';
import { SHORTCUT_NOTICE_MS, noticeFromOutcome, useShortcutNotice } from '@/store/useShortcutNotice';
import { useApp } from '@/store/useApp';
import { useAuth } from '@/store/useAuth';

const ctx = { userId: 'u1', spaceId: 'sp1' };
const showOk = () => useShortcutNotice.getState().show(noticeFromOutcome({ status: 'ok', title: '분유', logId: 'log1' }, ctx)!);

beforeEach(() => {
  jest.useFakeTimers();
  useShortcutNotice.getState().clear();
  useAuth.setState({ userId: 'u1' } as never);
  useApp.setState({ space: { id: 'sp1' }, logs: [{ id: 'log1' }] } as never);
});
afterEach(() => { jest.useRealTimers(); });

describe('noticeFromOutcome', () => {
  it('ok 는 제목 문구 + 되돌리기 logId', () => {
    expect(noticeFromOutcome({ status: 'ok', title: '분유', logId: 'log1' }, ctx)).toMatchObject({ kind: 'ok', message: "'분유' 완료했어요", logId: 'log1' });
  });
  it('already·gone·stale·open 은 되돌리기 없이 안내', () => {
    for (const status of ['already', 'gone', 'stale', 'open'] as const) {
      const n = noticeFromOutcome({ status }, ctx);
      expect(n?.kind).toBe('info');
      expect(n?.logId).toBeUndefined();
      expect(n?.message.length).toBeGreaterThan(0);
    }
  });
  it('signedOut·ignored 는 안내 없음', () => {
    expect(noticeFromOutcome({ status: 'signedOut' }, ctx)).toBeNull();
    expect(noticeFromOutcome({ status: 'ignored' }, ctx)).toBeNull();
  });
});

describe('ShortcutNotice 표시', () => {
  it('오늘 탭이 늦게 마운트돼도 보관된 안내를 보여준다', async () => {
    showOk(); // 마운트 전(cold start)
    await render(<ShortcutNotice />);
    expect(screen.getByTestId('shortcut-notice-text').props.children).toBe("'분유' 완료했어요");
    expect(screen.getByTestId('shortcut-notice-undo')).toBeTruthy();
  });

  it('보인 뒤 6초에 사라지고 다시 마운트해도 나타나지 않는다(1회)', async () => {
    showOk();
    const first = await render(<ShortcutNotice />);
    await act(async () => { jest.advanceTimersByTime(SHORTCUT_NOTICE_MS + 10); });
    expect(screen.queryByTestId('shortcut-notice')).toBeNull();
    await first.unmount();
    await render(<ShortcutNotice />);
    expect(screen.queryByTestId('shortcut-notice')).toBeNull();
  });

  it('탭을 떠났다 돌아와도 남은 시간만 유지(6초를 넘기지 않음)', async () => {
    showOk();
    const first = await render(<ShortcutNotice />);
    await act(async () => { jest.advanceTimersByTime(4000); });
    await first.unmount();
    await render(<ShortcutNotice />);
    expect(screen.getByTestId('shortcut-notice')).toBeTruthy();
    await act(async () => { jest.advanceTimersByTime(2100); });
    expect(screen.queryByTestId('shortcut-notice')).toBeNull();
  });

  it('공간이 바뀌면 안내가 남지 않는다', async () => {
    showOk();
    await render(<ShortcutNotice />);
    await act(async () => { useApp.setState({ space: { id: 'sp2' } } as never); });
    expect(screen.queryByTestId('shortcut-notice')).toBeNull();
  });

  it('로그아웃(다른 계정)이면 안내가 남지 않는다', async () => {
    showOk();
    await render(<ShortcutNotice />);
    await act(async () => { useAuth.setState({ userId: 'other' } as never); });
    expect(screen.queryByTestId('shortcut-notice')).toBeNull();
  });

  it('already 안내는 되돌리기 버튼 없음', async () => {
    useShortcutNotice.getState().show(noticeFromOutcome({ status: 'already', title: '분유' }, ctx)!);
    await render(<ShortcutNotice />);
    expect(screen.getByTestId('shortcut-notice')).toBeTruthy();
    expect(screen.queryByTestId('shortcut-notice-undo')).toBeNull();
  });
});

describe('되돌리기', () => {
  it('저장된 logId 로 한 번만 호출하고(중복 탭 무시) 완료 안내로 바뀐다', async () => {
    showOk();
    const undoCheckin = jest.fn(async (id: string) => { useApp.setState({ logs: [] } as never); void id; });
    const spy = jest.spyOn(useApp.getState(), 'undoCheckin').mockImplementation(undoCheckin);
    await render(<ShortcutNotice />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('shortcut-notice-undo'));
      fireEvent.press(screen.getByTestId('shortcut-notice-undo'));
    });
    expect(undoCheckin).toHaveBeenCalledTimes(1);
    expect(undoCheckin).toHaveBeenCalledWith('log1');
    expect(screen.getByTestId('shortcut-notice-text').props.children).toBe('완료를 되돌렸어요');
    expect(screen.queryByTestId('shortcut-notice-undo')).toBeNull();
    spy.mockRestore();
  });

  it('기록이 남아 있으면(실패) 실패 안내', async () => {
    showOk();
    const spy = jest.spyOn(useApp.getState(), 'undoCheckin').mockImplementation(async () => undefined);
    await render(<ShortcutNotice />);
    await act(async () => { fireEvent.press(screen.getByTestId('shortcut-notice-undo')); });
    expect(screen.getByTestId('shortcut-notice-text').props.children).toMatch(/되돌리지 못했어요/);
    expect(screen.queryByTestId('shortcut-notice-undo')).toBeNull();
    spy.mockRestore();
  });

  it('undoCheckin 이 throw 해도 실패 안내', async () => {
    showOk();
    await act(async () => {
      await useShortcutNotice.getState().undo({ undoCheckin: async () => { throw new Error('x'); }, stillLogged: () => false });
    });
    expect(useShortcutNotice.getState().notice?.message).toMatch(/되돌리지 못했어요/);
  });

  it('되돌리는 중 새 안내가 오면 늦은 결과가 덮어쓰지 않는다', async () => {
    showOk();
    let release!: () => void;
    const p = useShortcutNotice.getState().undo({ undoCheckin: () => new Promise<void>((r) => { release = r; }), stillLogged: () => false });
    useShortcutNotice.getState().clear();
    const id2 = useShortcutNotice.getState().show(noticeFromOutcome({ status: 'already', title: 'x' }, ctx)!);
    release();
    await p;
    expect(useShortcutNotice.getState().notice?.id).toBe(id2);
  });
});
