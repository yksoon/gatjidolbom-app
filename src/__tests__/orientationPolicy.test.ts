import { applyOrientation, resetOrientationPolicyForTest } from '@/lib/orientationPolicy.native';

const mockLockAsync = jest.fn();
const mockUnlockAsync = jest.fn();
jest.mock('expo-screen-orientation', () => ({
  lockAsync: (...a: unknown[]) => mockLockAsync(...a),
  unlockAsync: (...a: unknown[]) => mockUnlockAsync(...a),
  OrientationLock: { PORTRAIT_UP: 'PORTRAIT_UP' },
}));

describe('orientationPolicy', () => {
  beforeEach(() => {
    mockLockAsync.mockReset().mockResolvedValue(undefined);
    mockUnlockAsync.mockReset().mockResolvedValue(undefined);
    resetOrientationPolicyForTest();
  });

  it('회전 불가면 PORTRAIT_UP 잠금, 가능하면 해제', async () => {
    await applyOrientation(false);
    expect(mockLockAsync).toHaveBeenCalledWith('PORTRAIT_UP');
    await applyOrientation(true);
    expect(mockUnlockAsync).toHaveBeenCalledTimes(1);
  });

  it('같은 값 반복 호출은 생략', async () => {
    await applyOrientation(false);
    await applyOrientation(false);
    expect(mockLockAsync).toHaveBeenCalledTimes(1);
  });

  it('실패해도 throw 하지 않는다', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    mockLockAsync.mockRejectedValueOnce(new Error('boom'));
    await expect(applyOrientation(false)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
