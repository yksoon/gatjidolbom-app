import { bannerUnitId, TEST_BANNER_UNIT_ID, PROD_BANNER_UNIT_ID, AD_REQUEST_OPTIONS } from '@/config/ads';
import { DEFAULT_NOTIFICATION_PREFS, canReceive, normalizePrefs, permissionHint } from '@/lib/pushPrefs';

describe('광고 설정', () => {
  it('env 가 없으면 Google 테스트 배너 ID, 있으면 플랫폼별 값', () => {
    expect(bannerUnitId('ios', {}, false)).toBe(PROD_BANNER_UNIT_ID.ios);
    expect(bannerUnitId('android', {}, false)).toBe(PROD_BANNER_UNIT_ID.android);
    expect(bannerUnitId('ios', { ios: 'ca-app-pub-1/2' }, true)).toBe(TEST_BANNER_UNIT_ID);
    expect(bannerUnitId('ios')).toBe(TEST_BANNER_UNIT_ID);
    expect(bannerUnitId('ios', { ios: ' ca-app-pub-1/2 ' }, false)).toBe('ca-app-pub-1/2');
    expect(bannerUnitId('android', { ios: 'x', android: 'ca-app-pub-3/4' }, false)).toBe('ca-app-pub-3/4');
    expect(bannerUnitId('web', { ios: 'x', android: 'y' }, false)).toBe(TEST_BANNER_UNIT_ID);
  });
  it('맞춤형 허용: 비맞춤 강제 옵션 없음', () => {
    expect(AD_REQUEST_OPTIONS).not.toHaveProperty('requestNonPersonalizedAdsOnly');
  });
});

describe('알림 설정', () => {
  it('기본값: 둘 다 켜짐, 정시', () => {
    expect(normalizePrefs(null)).toEqual(DEFAULT_NOTIFICATION_PREFS);
    expect(normalizePrefs({ schedule_lead_minutes: 7 }).schedule_lead_minutes).toBe(0);
    expect(normalizePrefs({ schedule_lead_minutes: 10, checkin_enabled: false })).toEqual({ schedule_enabled: true, schedule_lead_minutes: 10, checkin_enabled: false });
  });
  it('수신 가능 조건과 안내 문구', () => {
    expect(canReceive('granted', true)).toBe(true);
    expect(canReceive('granted', false)).toBe(false);
    expect(canReceive('denied', true)).toBe(false);
    expect(permissionHint('denied')).toContain('설정');
    expect(permissionHint('granted')).toBeNull();
  });
});
