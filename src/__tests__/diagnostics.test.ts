import { buildDiagnosticsLine } from '@/lib/diagnostics';

describe('buildDiagnosticsLine', () => {
  it('값이 있으면 그대로', () => {
    expect(buildDiagnosticsLine({ label: '같이돌봄 v1.0.2 (빌드 17)', channel: 'production', runtime: '9c0a8849', updateId: '01a25d60' })).toBe(
      '[diag] 같이돌봄 v1.0.2 (빌드 17) channel=production runtime=9c0a8849 update=01a25d60',
    );
  });
  it('null이면 - 로 대체', () => {
    expect(buildDiagnosticsLine({ label: '같이돌봄', channel: null, runtime: undefined, updateId: '' })).toBe('[diag] 같이돌봄 channel=- runtime=- update=-');
  });
  it('embedded', () => {
    expect(buildDiagnosticsLine({ label: 'x', channel: 'production', runtime: 'r', updateId: 'embedded' })).toContain('update=embedded');
  });
});
