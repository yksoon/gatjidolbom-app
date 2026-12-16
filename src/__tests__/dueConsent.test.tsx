import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LocalMockRepository, type KeyValueStore } from '@/data/localMock';
import { setRepositoryForTest } from '@/data';
import { useApp } from '@/store/useApp';
import { BabyInfoCard } from '@/components/BabyInfoCard';
import { DueConsentGate, resetDueConsentGate } from '@/components/DueConsentGate';
import { policyUrl } from '@/constants';
import { DUE_CONSENT_VERSION, isFutureDate, mapDueConsentError, needsDueConsent } from '@/domain/dueConsent';
import { addDaysKey, dateKey } from '@/domain/kst';
import ko from '@/i18n/locales/ko.json';
import en from '@/i18n/locales/en.json';
import ja from '@/i18n/locales/ja.json';
import es from '@/i18n/locales/es.json';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

function memStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItem: async (k) => data.get(k) ?? null, setItem: async (k, v) => void data.set(k, v), removeItem: async (k) => void data.delete(k) };
}
const today = () => dateKey(new Date());
const future = () => addDaysKey(today(), 30);

async function boot() {
  resetDueConsentGate();
  setRepositoryForTest(new LocalMockRepository(memStore()));
  useApp.setState({ ready: false, space: undefined, error: null });
  await act(async () => { await useApp.getState().init(); });
}

describe('domain/dueConsent', () => {
  it('needsDueConsent: 미래 + 미동의만 true', () => {
    expect(needsDueConsent({ baby_birth_date: '2026-12-20', due_consent_at: null }, '2026-12-16')).toBe(true);
    expect(needsDueConsent({ baby_birth_date: '2026-12-20', due_consent_at: '2026-12-16T00:00:00Z' }, '2026-12-16')).toBe(false);
    expect(needsDueConsent({ baby_birth_date: '2026-12-16', due_consent_at: null }, '2026-12-16')).toBe(false); // 오늘은 과거 취급
    expect(needsDueConsent({ baby_birth_date: null, due_consent_at: null }, '2026-12-16')).toBe(false);
    expect(needsDueConsent(undefined, '2026-12-16')).toBe(false);
    expect(isFutureDate('2026-12-17', '2026-12-16')).toBe(true);
  });
  it('서버 오류를 사용자 언어 문구로 바꾼다', () => {
    expect(mapDueConsentError(new Error('due_date_consent_required'))).toBe(ko.dueConsent.errors.required);
    expect(mapDueConsentError(new Error('not_member'))).toBe(ko.dueConsent.errors.notMember);
    expect(mapDueConsentError(new Error('boom'))).toBe(ko.dueConsent.errors.generic);
  });
  it('4개 언어에 동의 문구 키가 모두 있다', () => {
    for (const l of [ko, en, ja, es]) {
      expect(Object.keys(l.dueConsent).sort()).toEqual(Object.keys(ko.dueConsent).sort());
      expect(Object.keys(l.dueConsent.errors).sort()).toEqual(Object.keys(ko.dueConsent.errors).sort());
      expect(l.baby.healthNote).toBeTruthy();
      expect(l.auth.termsLink && l.auth.privacyLink && l.auth.agreeBefore !== undefined).toBeTruthy();
    }
  });
});

describe('policyUrl', () => {
  it('언어별 URL, 미지원 언어는 en', () => {
    expect(policyUrl('privacy', 'ko')).toBe('https://yksoon.github.io/gatjidolbom/privacy.html');
    expect(policyUrl('terms', 'ko')).toBe('https://yksoon.github.io/gatjidolbom/terms.html');
    expect(policyUrl('privacy', 'en')).toBe('https://yksoon.github.io/gatjidolbom/privacy.en.html');
    expect(policyUrl('privacy', 'ja')).toBe('https://yksoon.github.io/gatjidolbom/privacy.ja.html');
    expect(policyUrl('terms', 'es')).toBe('https://yksoon.github.io/gatjidolbom/terms.es.html');
    expect(policyUrl('terms', 'fr')).toBe('https://yksoon.github.io/gatjidolbom/terms.en.html');
  });
});

describe('저장소(LocalMock) 동의 규칙', () => {
  beforeEach(boot);
  it('동의 없이 미래 날짜 저장 거부, 동의 후 허용, 철회하면 삭제', async () => {
    const repo = new LocalMockRepository(memStore());
    await expect(repo.updateBaby({ name: null, birthDate: future() })).rejects.toThrow('due_date_consent_required');
    await repo.updateBaby({ name: null, birthDate: '2025-01-01' }); // 과거 허용
    await repo.grantDueConsent(DUE_CONSENT_VERSION);
    await repo.updateBaby({ name: null, birthDate: future() });
    expect((await repo.load()).space.baby_birth_date).toBe(future());
    await repo.withdrawDueConsent();
    const sp = (await repo.load()).space;
    expect([sp.baby_birth_date, sp.due_consent_at, sp.due_consent_version]).toEqual([null, null, null]);
  });
});

describe('BabyInfoCard 동의 흐름', () => {
  beforeEach(boot);
  const type = (v: string) => fireEvent.changeText(screen.getByTestId('baby-birth-input'), v.replace(/-/g, ''));

  it('미래 날짜 저장 직전 시트: 거부하면 날짜는 저장되지 않는다', async () => {
    await render(<BabyInfoCard />);
    await type(future());
    await fireEvent.press(screen.getByTestId('baby-save'));
    expect(screen.getByTestId('due-consent-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('due-consent-decline'));
    expect(useApp.getState().space?.baby_birth_date ?? null).toBeNull();
    expect(useApp.getState().space?.due_consent_at ?? null).toBeNull();
  });
  it('동의하고 저장하면 동의 기록과 날짜가 함께 저장되고, 철회하면 삭제된다', async () => {
    await render(<BabyInfoCard />);
    await type(future());
    await fireEvent.press(screen.getByTestId('baby-save'));
    await fireEvent.press(screen.getByTestId('due-consent-agree'));
    await waitFor(() => expect(useApp.getState().space?.baby_birth_date).toBe(future()));
    expect(useApp.getState().space?.due_consent_version).toBe(DUE_CONSENT_VERSION);
    await fireEvent.press(screen.getByTestId('due-consent-withdraw'));
    await fireEvent.press(screen.getByTestId('confirm-ok'));
    await waitFor(() => expect(useApp.getState().space?.baby_birth_date ?? null).toBeNull());
    expect(useApp.getState().space?.due_consent_at ?? null).toBeNull();
  });
  it('과거 날짜(생년월일)는 시트 없이 저장된다', async () => {
    await render(<BabyInfoCard />);
    await type('2025-03-14');
    await fireEvent.press(screen.getByTestId('baby-save'));
    expect(screen.queryByTestId('due-consent-sheet')).toBeNull();
    expect(useApp.getState().space?.baby_birth_date).toBe('2025-03-14');
  });
});

describe('DueConsentGate (기존 미동의 예정일)', () => {
  beforeEach(boot);
  const seedLegacy = async () => {
    await act(async () => { useApp.setState({ space: { ...useApp.getState().space!, baby_birth_date: future(), due_consent_at: null } }); });
  };
  it('미동의 예정일이면 시트를 1회 띄우고, 동의하면 기록한다', async () => {
    await seedLegacy();
    await render(<DueConsentGate todayKey={today()} />);
    expect(screen.getByTestId('due-consent-sheet')).toBeTruthy();
    // LocalMock 의 저장소에는 날짜가 없으므로 동의만 기록되는지 확인
    await fireEvent.press(screen.getByTestId('due-consent-agree'));
    await waitFor(() => expect(useApp.getState().space?.due_consent_at).toBeTruthy());
  });
  it('동의 안 함(삭제)은 철회로 날짜를 지운다', async () => {
    await act(async () => { await useApp.getState().grantDueConsent(); await useApp.getState().updateBaby({ name: null, birthDate: future() }); });
    await act(async () => { useApp.setState({ space: { ...useApp.getState().space!, due_consent_at: null } }); });
    await render(<DueConsentGate todayKey={today()} />);
    await fireEvent.press(screen.getByTestId('due-consent-decline'));
    await waitFor(() => expect(useApp.getState().space?.baby_birth_date ?? null).toBeNull());
  });
  it('동의가 이미 있거나 과거 날짜면 시트가 없다, 세션당 1회', async () => {
    await act(async () => { useApp.setState({ space: { ...useApp.getState().space!, baby_birth_date: '2025-01-01', due_consent_at: null } }); });
    await render(<DueConsentGate todayKey={today()} />);
    expect(screen.queryByTestId('due-consent-sheet')).toBeNull();
  });
});
