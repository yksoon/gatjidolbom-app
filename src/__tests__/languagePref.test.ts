import AsyncStorage from '@react-native-async-storage/async-storage';
import { applyLanguagePref, currentLocale, detectLanguage, i18n, setUserLanguage, syncLanguageWithDevice, t } from '@/i18n';
import { LANGUAGE_KEY, parseLanguagePref, useLanguageStore } from '@/i18n/languagePref';
import { formatDayWithDow } from '@/i18n/format';
import { policyUrl } from '@/constants';
import { isKoreanAudience } from '@/auth/providers';
import { usePush } from '@/store/usePush';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ getSupabase: () => ({ rpc: (...a: unknown[]) => mockRpc(...a) }) }));
jest.mock('@/native/push', () => ({
  pushPlatform: 'ios',
  pushSupported: true,
  getPermission: jest.fn(async () => 'granted'),
  requestPermission: jest.fn(async () => 'granted'),
  getPushToken: jest.fn(async () => 'ExponentPushToken[abc]'),
}));

afterEach(async () => {
  setUserLanguage(null);
  await i18n.changeLanguage('ko');
  await AsyncStorage.clear();
  useLanguageStore.setState({ pref: 'system', hydrated: false });
});

describe('parseLanguagePref', () => {
  it('지원 값만 통과', () => {
    expect(parseLanguagePref('system')).toBe('system');
    expect(parseLanguagePref('ja')).toBe('ja');
    expect(parseLanguagePref('fr')).toBeNull();
    expect(parseLanguagePref(null)).toBeNull();
  });
});

describe('useLanguageStore', () => {
  it('명시 선택은 저장, system 은 키 삭제', async () => {
    await useLanguageStore.getState().setPref('en');
    expect(await AsyncStorage.getItem(LANGUAGE_KEY)).toBe('en');
    await useLanguageStore.getState().setPref('system');
    expect(await AsyncStorage.getItem(LANGUAGE_KEY)).toBeNull();
  });
  it('hydrate 가 저장값을 복원, 잘못된 값은 system', async () => {
    await AsyncStorage.setItem(LANGUAGE_KEY, 'es');
    await useLanguageStore.getState().hydrate();
    expect(useLanguageStore.getState()).toMatchObject({ pref: 'es', hydrated: true });
    await AsyncStorage.setItem(LANGUAGE_KEY, 'xx');
    await useLanguageStore.getState().hydrate();
    expect(useLanguageStore.getState().pref).toBe('system');
  });
});

describe('언어 우선순위', () => {
  it('선택 언어가 기기 언어보다 우선, system 복귀 시 기기 언어', () => {
    // jest 기기 언어는 en. 선택 ja 는 기기보다 우선하고, system 복귀 시 기기 언어(en).
    expect(applyLanguagePref('ja')).toBe(true);
    expect(detectLanguage()).toBe('ja');
    expect(currentLocale()).toBe('ja');
    expect(t('common.splashCopy')).not.toBe('');
    expect(applyLanguagePref('ja')).toBe(false);
    expect(applyLanguagePref('system')).toBe(true);
    expect(currentLocale()).toBe('en');
  });
  it('선택 중에는 syncLanguageWithDevice 가 false', () => {
    applyLanguagePref('ja');
    expect(syncLanguageWithDevice()).toBe(false);
    expect(currentLocale()).toBe('ja');
    applyLanguagePref('system');
    void i18n.changeLanguage('ko');
    expect(syncLanguageWithDevice()).toBe(true); // 선택이 없으면 기기 언어(en)를 따른다
    expect(currentLocale()).toBe('en');
  });
  it('방침 URL·날짜 포맷·로그인 순서가 선택 언어를 따른다', () => {
    applyLanguagePref('ja');
    expect(policyUrl('privacy')).toContain('privacy.ja.html');
    const ja = formatDayWithDow('2026-12-17');
    applyLanguagePref('en');
    expect(formatDayWithDow('2026-12-17')).not.toBe(ja);
    expect(isKoreanAudience(currentLocale(), null)).toBe(false);
    applyLanguagePref('ko');
    expect(isKoreanAudience(currentLocale(), null)).toBe(true);
  });
});

describe('usePush.refreshLocale', () => {
  it('토큰이 있으면 새 locale 로 RPC 재등록', async () => {
    mockRpc.mockReset().mockResolvedValue({ error: null });
    usePush.setState({ token: 'ExponentPushToken[abc]' });
    mockRpc.mockClear();
    applyLanguagePref('es');
    await usePush.getState().refreshLocale();
    expect(mockRpc).toHaveBeenCalledWith('register_push_token', { p_token: 'ExponentPushToken[abc]', p_platform: 'ios', p_locale: 'es' });
  });
});
