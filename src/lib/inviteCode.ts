/** 초대 코드 8자(대문자+숫자, I/O/0/1 제외). 표시는 ABCD-EFGH, 입력은 하이픈·공백·소문자 허용. */
export function normalizeInviteCode(input: string): string {
  return input.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}
export function formatInviteCode(code: string): string {
  const c = normalizeInviteCode(code);
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}
export function isPlausibleInviteCode(input: string): boolean {
  return /^[A-HJ-NP-Z2-9]{6,8}$/.test(normalizeInviteCode(input));
}
