/** 웹은 브라우저 창이 방향을 정하므로 no-op. */
export function applyOrientation(_allowRotate: boolean): Promise<void> {
  return Promise.resolve();
}
export function resetOrientationPolicyForTest(): void {}
