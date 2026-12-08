import { EMPTY_AD_STATUS, adErrorName, formatAdStatus, summarizeAdError } from '@/utils/adStatus';
import { useAdStatus } from '@/store/useAdStatus';

describe('광고 상태', () => {
  beforeEach(() => useAdStatus.setState({ ...EMPTY_AD_STATUS }));

  it('오류 코드를 읽기 쉬운 이름으로 바꾼다', () => {
    expect(adErrorName('0')).toBe('내부 오류');
    expect(adErrorName('1')).toBe('잘못된 요청');
    expect(adErrorName('2')).toBe('네트워크');
    expect(adErrorName('3')).toBe('No fill(보낼 광고 없음)');
    expect(adErrorName('googleMobileAds/error-code-no-fill')).toBe('No fill(보낼 광고 없음)');
    expect(adErrorName('googleMobileAds/no-fill')).toBe('No fill(보낼 광고 없음)');
    expect(adErrorName('googleMobileAds/network-error')).toBe('네트워크');
    expect(adErrorName('googleMobileAds/invalid-request')).toBe('잘못된 요청');
    expect(adErrorName('googleMobileAds/internal-error')).toBe('내부 오류');
    expect(adErrorName('googleMobileAds/app-id-missing')).toBe('앱 ID 누락');
    expect(adErrorName('googleMobileAds/unknown-xyz')).toBe('알 수 없음');
    expect(adErrorName('9')).toBe('알 수 없음');
  });

  it('message 는 80자로 자른다', () => {
    expect(summarizeAdError({ code: 3, message: 'x'.repeat(200) }).message).toHaveLength(80);
    expect(summarizeAdError(undefined)).toEqual({ code: '?', message: '' });
  });

  it('요청 전/로드됨/실패/무료 아님 문구', () => {
    expect(formatAdStatus(EMPTY_AD_STATUS, true)).toBe('광고: 요청 전');
    expect(formatAdStatus(EMPTY_AD_STATUS, false)).toBe('광고 없음(플랜)');
    const s = useAdStatus.getState();
    s.recordRequest(); s.recordLoaded(); s.recordLoaded(); s.recordLoaded();
    expect(formatAdStatus(useAdStatus.getState(), true)).toBe('광고: 로드됨 · 3/3');
  });

  it('실패 기록과 문구', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    useAdStatus.getState().recordFailed({ code: 'googleMobileAds/error-code-no-fill', message: 'No ad to show' });
    const st = useAdStatus.getState();
    expect(st.failures).toBe(1);
    expect(formatAdStatus(st, true)).toBe('광고: 실패 code no-fill (No fill(보낼 광고 없음)) · 0/1');
    useAdStatus.getState().recordFailed({ code: '3', message: 'm' });
    expect(formatAdStatus(useAdStatus.getState(), true)).toBe('광고: 실패 code 3 (No fill(보낼 광고 없음)) · 0/2');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
