import React from 'react';
import { render, screen } from '@testing-library/react-native';
import ko from '@/i18n/locales/ko.json';
import en from '@/i18n/locales/en.json';
import ja from '@/i18n/locales/ja.json';
import es from '@/i18n/locales/es.json';
import { currentLocale, i18n, resolveLanguage, t } from '@/i18n';
import { formatClock, formatDayWithDow, formatYearMonth, weekdayShortNames } from '@/i18n/format';
import { DEFAULT_SPACE_TIME_ZONE, isDeviceOutsideSpaceZone } from '@/domain/kst';
import { isKoreanAudience, splitProvidersForAudience } from '@/auth/providers';
import { KstNotice } from '@/components/KstNotice';
import { babyMessage } from '@/domain/babyDays';
import { formatRecurrence } from '@/domain/recurrence';

const flatten = (o: Record<string, unknown>, prefix = ''): Record<string, string> =>
  Object.entries(o).reduce<Record<string, string>>((acc, [k, v]) => {
    if (v && typeof v === 'object') Object.assign(acc, flatten(v as Record<string, unknown>, `${prefix}${k}.`));
    else acc[`${prefix}${k}`] = String(v);
    return acc;
  }, {});

const LOCALES = { ko: flatten(ko), en: flatten(en), ja: flatten(ja), es: flatten(es) };
const vars = (s: string) => [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();

afterEach(() => void i18n.changeLanguage('ko'));

describe('resolveLanguage', () => {
  it('지원 언어는 그대로, 미지원은 en', () => {
    expect(resolveLanguage([{ languageCode: 'ko' }])).toBe('ko');
    expect(resolveLanguage([{ languageCode: 'ja', regionCode: 'JP' }])).toBe('ja');
    expect(resolveLanguage([{ languageCode: 'es', regionCode: 'MX' }])).toBe('es');
    expect(resolveLanguage([{ languageCode: 'en' }])).toBe('en');
    expect(resolveLanguage([{ languageCode: 'fr' }])).toBe('en');
    expect(resolveLanguage([{ languageCode: 'zh' }])).toBe('en');
    expect(resolveLanguage([])).toBe('en');
    expect(resolveLanguage(null)).toBe('en');
  });
  it('첫 선호 언어가 미지원이면 다음 선호 언어를 본다', () => {
    expect(resolveLanguage([{ languageCode: 'fr' }, { languageCode: 'ja' }])).toBe('ja');
  });
});

describe('번역 JSON', () => {
  const koKeys = Object.keys(LOCALES.ko).sort();
  for (const lang of ['en', 'ja', 'es'] as const) {
    it(`${lang}: ko 와 키 집합이 같다`, () => {
      expect(Object.keys(LOCALES[lang]).sort()).toEqual(koKeys);
    });
    it(`${lang}: 빈 값이 없고 {{변수}}가 ko 와 같다(복수형 count 제외)`, () => {
      for (const k of koKeys) {
        expect(LOCALES[lang][k].trim()).not.toBe('');
        expect({ k, v: vars(LOCALES[lang][k]) }).toEqual({ k, v: vars(LOCALES.ko[k]) });
      }
    });
  }
  it('ko 는 빈 값이 없다', () => {
    for (const k of koKeys) expect(LOCALES.ko[k].trim()).not.toBe('');
  });
});

describe('언어 전환', () => {
  it('언어를 바꾸면 같은 키가 새 언어로 나온다', async () => {
    expect(t('tabs.today')).toBe('오늘');
    await i18n.changeLanguage('en');
    expect(currentLocale()).toBe('en');
    expect(t('tabs.today')).toBe('Today');
    await i18n.changeLanguage('ja');
    expect(t('tabs.today')).toBe('今日');
    await i18n.changeLanguage('es');
    expect(t('tabs.today')).toBe('Hoy');
  });
  it('복수형: en 은 one/other, ko 는 other', async () => {
    await i18n.changeLanguage('en');
    expect(t('common.countItems', { count: 1 })).toBe('1 record');
    expect(t('common.countItems', { count: 3 })).toBe('3 records');
    await i18n.changeLanguage('ko');
    expect(t('common.countItems', { count: 1 })).toBe('1건');
  });
  it('도메인 문구도 언어를 따른다', async () => {
    await i18n.changeLanguage('en');
    expect(formatRecurrence([0, 6])).toBe('Weekend');
    expect(babyMessage({ baby_name: 'Mia', baby_birth_date: '2026-01-01' }, '2026-01-10')?.text).toBe('🌱 Day 10 with Mia');
  });
});

describe('format', () => {
  it('요일·시각·월 표기', async () => {
    expect(weekdayShortNames()).toEqual(['일', '월', '화', '수', '목', '금', '토']);
    expect(formatYearMonth(2026, 12)).toBe('2026년 12월');
    await i18n.changeLanguage('en');
    expect(weekdayShortNames()[0]).toBe('Sun');
    expect(formatClock('15:30')).toMatch(/3:30\s?PM/);
    expect(formatDayWithDow('2026-07-05')).toContain('Jul');
    await i18n.changeLanguage('ja');
    expect(formatClock('15:30')).toBe('15:30');
  });
});

describe('로그인 노출 분기', () => {
  it('ko 또는 KR 이면 4개 모두 기본 노출', () => {
    expect(isKoreanAudience('ko', 'US')).toBe(true);
    expect(isKoreanAudience('en', 'KR')).toBe(true);
    const s = splitProvidersForAudience(true);
    expect(s.primary.map((p) => p.id)).toEqual(['apple', 'kakao', 'naver', 'google']);
    expect(s.more).toEqual([]);
  });
  it('그 외에는 Apple·Google 만 앞에, 카카오·네이버는 접힘', () => {
    expect(isKoreanAudience('en', 'US')).toBe(false);
    expect(isKoreanAudience('ja', null)).toBe(false);
    const s = splitProvidersForAudience(false);
    expect(s.primary.map((p) => p.id)).toEqual(['apple', 'google']);
    expect(s.more.map((p) => p.id)).toEqual(['kakao', 'naver']);
  });
});

describe('KST 안내', () => {
  it('기기 시간대가 Asia/Seoul 이 아닐 때만', async () => {
    expect(DEFAULT_SPACE_TIME_ZONE).toBe('Asia/Seoul');
    expect(isDeviceOutsideSpaceZone('Asia/Seoul')).toBe(false);
    expect(isDeviceOutsideSpaceZone('America/New_York')).toBe(true);
    expect(isDeviceOutsideSpaceZone(undefined)).toBe(isDeviceOutsideSpaceZone(Intl.DateTimeFormat().resolvedOptions().timeZone));
    await render(<KstNotice zone="America/New_York" />);
    expect(screen.getByTestId('kst-notice')).toBeTruthy();
  });
  it('서울이면 보이지 않는다', async () => {
    await render(<KstNotice zone="Asia/Seoul" />);
    expect(screen.queryByTestId('kst-notice')).toBeNull();
  });
});
