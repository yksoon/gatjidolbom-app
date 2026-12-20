import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { refreshHaptic, completeHaptic as completeStub } from '@/native/haptics';
import { completeHaptic } from '@/native/haptics.native';

const setPlatform = (os: string, version: string | number) => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
  Object.defineProperty(Platform, 'Version', { configurable: true, get: () => version });
};

describe('haptics 웹 스텁', () => {
  it('예외 없이 no-op', () => {
    expect(() => refreshHaptic()).not.toThrow();
    expect(() => completeStub()).not.toThrow();
  });
});

describe('completeHaptic (native)', () => {
  const orig = { os: Platform.OS, ver: Platform.Version };
  beforeEach(() => jest.clearAllMocks());
  afterAll(() => setPlatform(orig.os, orig.ver));

  it('iOS: notification Success', () => {
    setPlatform('ios', '17.0');
    completeHaptic();
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  });
  it('Android 30: Confirm', () => {
    setPlatform('android', 30);
    completeHaptic();
    expect(Haptics.performAndroidHapticsAsync).toHaveBeenCalledWith('confirm');
  });
  it('Android 29: Virtual_Key', () => {
    setPlatform('android', 29);
    completeHaptic();
    expect(Haptics.performAndroidHapticsAsync).toHaveBeenCalledWith('virtual-key');
  });
  it('reject/throw 여도 throw 하지 않음', () => {
    setPlatform('android', 34);
    (Haptics.performAndroidHapticsAsync as jest.Mock).mockRejectedValueOnce(new Error('x'));
    expect(() => completeHaptic()).not.toThrow();
    setPlatform('ios', '17');
    (Haptics.notificationAsync as jest.Mock).mockImplementationOnce(() => { throw new Error('y'); });
    expect(() => completeHaptic()).not.toThrow();
  });
});
