import { i18n } from '@/i18n';
import { mapAuthError } from '@/auth/errors';
import { mapServerMessage } from '@/i18n/serverErrors';
import { judgeSessionError, toApiError } from '@/lib/sessionCheck';
import ko from '@/i18n/locales/ko.json';
import en from '@/i18n/locales/en.json';
import ja from '@/i18n/locales/ja.json';
import es from '@/i18n/locales/es.json';

const LOCALES = { ko, en, ja, es } as const;
const SAMPLES: [string, string][] = [
  ['로그인이 필요해요.', 'notAuthenticated'],
  ['not authenticated', 'notAuthenticated'],
  ['이미 가족 공간에 속해 있어요.', 'alreadyInSpace'],
  ['초대 코드를 찾을 수 없어요. 코드를 다시 확인해 주세요.', 'inviteNotFound'],
  ['올바르지 않은 시간대예요.', 'invalidTimeZone'],
  ['not_member', 'notMember'],
];
const sv = (l: keyof typeof LOCALES) => LOCALES[l].serverErrors as Record<string, string>;

afterEach(async () => {
  await i18n.changeLanguage('ko');
});

describe('서버 오류 i18n', () => {
  it.each(['ko', 'en', 'ja', 'es'] as const)('%s: 대표 원문이 해당 언어로 매핑', async (l) => {
    await i18n.changeLanguage(l);
    for (const [raw, key] of SAMPLES) {
      expect(mapServerMessage(raw)).toBe(sv(l)[key]);
      expect(mapAuthError(raw)).toBe(sv(l)[key]);
    }
  });

  it('ko 값은 서버 원문과 동일', () => {
    expect(sv('ko').inviteNotFound).toBe('초대 코드를 찾을 수 없어요. 코드를 다시 확인해 주세요.');
  });

  it('표 밖 한글: ko 는 원문, en 은 generic+코드(한글 미노출)', async () => {
    const raw = '처음 보는 서버 오류예요.';
    expect(mapAuthError({ message: raw, code: 'P0001' })).toBe(raw);
    await i18n.changeLanguage('en');
    const out = mapAuthError({ message: raw, code: 'P0001' });
    expect(out).not.toMatch(/[가-힣]/);
    expect(out).toContain(en.errors.generic);
    expect(out).toContain('P0001');
  });

  it('언어별 키 집합 일치', () => {
    const base = Object.keys(sv('ko')).sort();
    for (const l of ['en', 'ja', 'es'] as const) expect(Object.keys(sv(l)).sort()).toEqual(base);
  });

  it('toApiError 코드·상태 보존(번역 메시지에도 판정 불변)', async () => {
    await i18n.changeLanguage('en');
    const e = toApiError({ message: '로그인이 필요해요.', code: 'user_not_found', status: 401 }, mapAuthError('로그인이 필요해요.'));
    expect(e.message).toBe(en.serverErrors.notAuthenticated);
    expect(e.code).toBe('user_not_found');
    expect(judgeSessionError(e)).toBe(judgeSessionError({ code: 'user_not_found', status: 401 }));
  });
});
