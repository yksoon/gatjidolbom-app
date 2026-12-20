import AsyncStorage from '@react-native-async-storage/async-storage';
import { BADGE_PREF_KEY, useBadgePref } from '@/store/useBadgePref';
import { createAppBadge } from '@/lib/appBadge';

describe('useBadgePref', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useBadgePref.setState({ enabled: true, hydrated: false });
  });
  it('기본 켜짐', async () => {
    await useBadgePref.getState().hydrate();
    expect(useBadgePref.getState()).toMatchObject({ enabled: true, hydrated: true });
  });
  it('끄면 저장되고 재시작 후 복원, 켜면 키 삭제', async () => {
    await useBadgePref.getState().setEnabled(false);
    expect(await AsyncStorage.getItem(BADGE_PREF_KEY)).toBe('off');
    useBadgePref.setState({ enabled: true, hydrated: false });
    await useBadgePref.getState().hydrate();
    expect(useBadgePref.getState().enabled).toBe(false);
    await useBadgePref.getState().setEnabled(true);
    expect(await AsyncStorage.getItem(BADGE_PREF_KEY)).toBeNull();
  });
});

describe('createAppBadge getSig', () => {
  it('값이 같아도 서명이 바뀌면 apply', () => {
    let sig = 'a';
    const apply = jest.fn();
    const b = createAppBadge({ getCount: () => 1, getSig: () => sig, apply });
    b.update();
    b.update();
    expect(apply).toHaveBeenCalledTimes(1);
    sig = 'b';
    b.update();
    expect(apply).toHaveBeenCalledTimes(2);
  });
});
