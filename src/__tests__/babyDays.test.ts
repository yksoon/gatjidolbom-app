import { babyDays, babyMessage, parseBirthInput, withJosa } from '@/domain/babyDays';
import { dateKey } from '@/domain/kst';

describe('babyDays', () => {
  it('출생일은 1일째, 100일째', () => {
    expect(babyDays('2026-01-01', '2026-01-01')).toEqual({ kind: 'after', day: 1 });
    expect(babyDays('2026-01-01', '2026-04-10')).toEqual({ kind: 'after', day: 100 });
  });
  it('윤년 2/29 포함', () => {
    expect(babyDays('2024-02-28', '2024-03-01')).toEqual({ kind: 'after', day: 3 });
    expect(babyDays('2024-02-29', '2025-02-28')).toEqual({ kind: 'after', day: 366 });
  });
  it('KST 자정 경계(UTC 15:00)', () => {
    const before = dateKey(new Date('2026-06-10T14:59:00Z'));
    const after = dateKey(new Date('2026-06-10T15:00:00Z'));
    expect(babyDays('2026-06-10', before)).toEqual({ kind: 'after', day: 1 });
    expect(babyDays('2026-06-10', after)).toEqual({ kind: 'after', day: 2 });
  });
  it('미래는 D-N', () => {
    expect(babyDays('2026-12-31', '2026-12-08')).toEqual({ kind: 'before', daysLeft: 23 });
  });
  it('조사 받침 유무', () => {
    expect(withJosa('하린')).toBe('하린이와');
    expect(withJosa('하준')).toBe('하준이와');
    expect(withJosa('하나')).toBe('하나와');
    expect(withJosa('Leo')).toBe('Leo와');
    expect(withJosa('A1')).toBe('A1와');
  });
  it('입력 파싱', () => {
    expect(parseBirthInput('20260314', '2026-12-09').value).toBe('2026-03-14');
    expect(parseBirthInput('2026.03.14', '2026-12-09').value).toBe('2026-03-14');
    expect(parseBirthInput('', '2026-12-09')).toEqual({ value: null });
    expect(parseBirthInput('2026-02-30', '2026-12-09').error).toBeTruthy();
    expect(parseBirthInput('1999-01-01', '2026-12-09').error).toBeTruthy();
    expect(parseBirthInput('2027-12-09', '2026-12-09').error).toBeTruthy();
    expect(parseBirthInput('abc', '2026-12-09').error).toBeTruthy();
  });
  it('문구', () => {
    expect(babyMessage({}, '2026-01-01')).toBeNull();
    expect(babyMessage({ baby_name: '하린', baby_birth_date: '2026-01-01' }, '2026-05-08')?.text).toBe('🌱 하린이와 만난 지 4개월 8일째 (128일)');
    expect(babyMessage({ baby_birth_date: '2026-01-01' }, '2026-04-10')?.highlight).toBe(true);
    expect(babyMessage({ baby_name: '하린', baby_birth_date: '2026-12-31' }, '2026-12-08')?.text).toBe('하린이를 만나기까지 D-23');
  });
  it.each([
    ['2025-09-02', '2026-12-09', '도윤', '🌱 도윤이와 만난 지 15개월 8일째 (464일)', false],
    ['2026-01-01', '2026-01-01', '하린', '🌱 하린이와 만난 지 1일째', false],
    ['2026-01-01', '2026-01-31', '하린', '🌱 하린이와 만난 지 31일째', false],
    ['2026-01-01', '2026-02-01', '하린', '🌱 하린이와 만난 지 꼭 1개월 (32일)', false],
    ['2026-01-01', '2026-02-02', '하린', '🌱 하린이와 만난 지 1개월 2일째 (33일)', false],
    ['2026-01-31', '2026-02-28', '하린', '🌱 하린이와 만난 지 꼭 1개월 (29일)', false],
    ['2026-01-31', '2026-03-01', '하린', '🌱 하린이와 만난 지 1개월 2일째 (30일)', false],
    ['2026-01-31', '2026-03-31', '하린', '🌱 하린이와 만난 지 꼭 2개월 (60일)', false],
    ['2026-01-01', '2026-04-10', '하린', '오늘은 만난 지 100일, 함께 축하해요 🎉', true],
    ['2024-01-01', '2024-12-31', '하린', '🌱 하린이와 만난 지 11개월 31일째 (366일)', false],
    ['2024-02-29', '2025-02-28', '하린', '오늘은 만난 지 1년, 함께 축하해요 🎉', true],
    ['2023-03-14', '2026-03-14', '하린', '오늘은 만난 지 3년, 함께 축하해요 🎉', true],
    ['2026-12-31', '2026-12-08', '하린', '하린이를 만나기까지 D-23', false],
  ])('달력 개월 문구 %s -> %s', (birth, today, name, text, highlight) => {
    const m = babyMessage({ baby_name: name, baby_birth_date: birth }, today);
    expect(m?.text).toBe(text);
    expect(m?.highlight).toBe(highlight);
  });
});
