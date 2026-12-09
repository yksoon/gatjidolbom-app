import { formatAppVersion } from '@/utils/appVersion';

describe('formatAppVersion', () => {
  it('네이티브 버전+빌드', () => {
    expect(formatAppVersion({ platform: 'ios', nativeVersion: '1.0.1', nativeBuild: '16', configVersion: '1.0.0' })).toBe('앱 · 같이돌봄 v1.0.1 (16)');
  });
  it('빌드 없음', () => {
    expect(formatAppVersion({ platform: 'android', nativeVersion: '1.0.1', nativeBuild: '', configVersion: null })).toBe('앱 · 같이돌봄 v1.0.1');
  });
  it('native null이면 config 대체', () => {
    expect(formatAppVersion({ platform: 'ios', nativeVersion: null, nativeBuild: null, configVersion: '1.0.1' })).toBe('앱 · 같이돌봄 v1.0.1');
  });
  it('웹은 빌드 번호 제외', () => {
    expect(formatAppVersion({ platform: 'web', nativeVersion: null, nativeBuild: '16', configVersion: '1.0.1' })).toBe('웹 미리보기 · 같이돌봄 v1.0.1');
  });
  it('모두 null', () => {
    expect(formatAppVersion({ platform: 'ios' })).toBe('앱 · 같이돌봄');
    expect(formatAppVersion({ platform: 'web' })).toBe('웹 미리보기 · 같이돌봄');
  });
});
