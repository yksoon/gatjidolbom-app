import { Platform } from 'react-native';
import * as Updates from 'expo-updates';
import { checkAndApplyUpdate, isOtaAvailable, otaInfo } from '@/utils/ota';

jest.mock('expo-updates', () => ({
  isEnabled: true,
  channel: 'production',
  runtimeVersion: 'abcdef1234567890',
  updateId: '11112222-3333',
  isEmbeddedLaunch: false,
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
  reloadAsync: jest.fn(),
}));

const mockUpdates = Updates as unknown as Record<string, jest.Mock>;
const g = globalThis as unknown as { __DEV__: boolean };
const origDev = g.__DEV__;
const origOS = Platform.OS;
afterEach(() => {
  g.__DEV__ = origDev;
  (Platform as { OS: string }).OS = origOS;
  jest.clearAllMocks();
});

describe('ota 가드', () => {
  it('개발 빌드에서는 사용 불가', async () => {
    g.__DEV__ = true;
    expect(isOtaAvailable()).toBe(false);
    expect(otaInfo()).toBeNull();
    expect(await checkAndApplyUpdate()).toBe('unavailable');
    expect(mockUpdates.checkForUpdateAsync).not.toHaveBeenCalled();
  });
  it('웹에서는 사용 불가', async () => {
    g.__DEV__ = false;
    (Platform as { OS: string }).OS = 'web';
    expect(isOtaAvailable()).toBe(false);
    expect(await checkAndApplyUpdate()).toBe('unavailable');
  });
  it('릴리스 네이티브에서 정보 표시', () => {
    g.__DEV__ = false;
    (Platform as { OS: string }).OS = 'ios';
    expect(otaInfo()).toEqual({ channel: 'production', runtime: 'abcdef12', updateId: '11112222' });
  });
  it('새 업데이트 없으면 latest, 있으면 reload', async () => {
    g.__DEV__ = false;
    (Platform as { OS: string }).OS = 'ios';
    mockUpdates.checkForUpdateAsync.mockResolvedValueOnce({ isAvailable: false });
    expect(await checkAndApplyUpdate()).toBe('latest');
    mockUpdates.checkForUpdateAsync.mockResolvedValueOnce({ isAvailable: true });
    expect(await checkAndApplyUpdate()).toBe('reloading');
    expect(mockUpdates.fetchUpdateAsync).toHaveBeenCalled();
    expect(mockUpdates.reloadAsync).toHaveBeenCalled();
  });
  it('오류는 error', async () => {
    g.__DEV__ = false;
    (Platform as { OS: string }).OS = 'ios';
    mockUpdates.checkForUpdateAsync.mockRejectedValueOnce(new Error('x'));
    expect(await checkAndApplyUpdate()).toBe('error');
  });
});
