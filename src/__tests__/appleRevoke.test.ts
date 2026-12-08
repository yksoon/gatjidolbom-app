import { createVerify, generateKeyPairSync } from 'crypto';
import {
  base64url,
  createAppleClientSecret,
  decodeJwtPayload,
  findAppleSub,
  formBody,
  pemToDer,
} from '../../supabase/functions/apple-revoke/helpers';
import { MSG_APPLE_REVOKE_CANCELED, needsAppleRevoke, revokeAppleBeforeDelete } from '@/auth/appleRevoke';

jest.mock('expo-apple-authentication', () => ({ signInAsync: jest.fn() }));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const apple = require('expo-apple-authentication') as { signInAsync: jest.Mock };

describe('apple-revoke helpers', () => {
  it('base64url 은 패딩·+/ 없이 인코딩', () => {
    expect(base64url(new Uint8Array([251, 255, 254]))).toBe('-__-');
    expect(base64url('ab')).toBe('YWI');
  });

  it('client_secret 은 ES256 JWT 이고 서명이 검증된다', async () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    const jwt = await createAppleClientSecret({ teamId: 'TEAM123456', keyId: 'KEY1234567', clientId: 'com.example.app', privateKeyPem: pem, nowSec: 1000, ttlSec: 300 });
    const [h, c, s] = jwt.split('.');
    expect(JSON.parse(Buffer.from(h, 'base64url').toString())).toEqual({ alg: 'ES256', kid: 'KEY1234567', typ: 'JWT' });
    expect(JSON.parse(Buffer.from(c, 'base64url').toString())).toEqual({ iss: 'TEAM123456', iat: 1000, exp: 1300, aud: 'https://appleid.apple.com', sub: 'com.example.app' });
    const ok = createVerify('SHA256').update(`${h}.${c}`).verify({ key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
    expect(ok).toBe(true);
  });

  it('시크릿에 줄바꿈이 \\n 리터럴로 들어와도 PEM 을 읽는다', () => {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    expect(Array.from(pemToDer(pem.replace(/\n/g, '\\n')))).toEqual(Array.from(pemToDer(pem)));
  });

  it('id_token payload 디코드, 깨진 값은 null', () => {
    const jwt = `x.${Buffer.from(JSON.stringify({ sub: 'apple.sub.1' })).toString('base64url')}.y`;
    expect(decodeJwtPayload(jwt)?.sub).toBe('apple.sub.1');
    expect(decodeJwtPayload('abc')).toBeNull();
    expect(decodeJwtPayload('a.%%%.c')).toBeNull();
  });

  it('Apple identity 의 sub 를 찾는다', () => {
    expect(findAppleSub({ identities: [{ provider: 'email', id: 'e' }, { provider: 'apple', id: 'ident', identity_data: { sub: 'S1' } }] })).toBe('S1');
    expect(findAppleSub({ identities: [{ provider: 'apple', id: 'S2' }] })).toBe('S2');
    expect(findAppleSub({ identities: [{ provider: 'google', id: 'g' }] })).toBeNull();
    expect(findAppleSub(null)).toBeNull();
  });

  it('form 본문 인코딩', () => {
    expect(formBody({ a: '1 2', b: 'x&y' })).toBe('a=1+2&b=x%26y');
  });
});

describe('앱 쪽 Apple 연결 해제', () => {
  beforeEach(() => apple.signInAsync.mockReset());

  it('iOS 의 Apple 로그인 사용자만 대상', () => {
    expect(needsAppleRevoke('apple', 'ios')).toBe(true);
    expect(needsAppleRevoke('apple', 'web')).toBe(false);
    expect(needsAppleRevoke('google', 'ios')).toBe(false);
  });

  it('code 를 Edge Function 에 보낸다', async () => {
    apple.signInAsync.mockResolvedValue({ authorizationCode: 'CODE1' });
    const invoke = jest.fn().mockResolvedValue({ data: { revoked: true }, error: null });
    await revokeAppleBeforeDelete({ functions: { invoke } } as never);
    expect(invoke).toHaveBeenCalledWith('apple-revoke', { body: { authorization_code: 'CODE1' } });
  });

  it('재인증을 취소하면 탈퇴를 중단(함수 미호출)', async () => {
    apple.signInAsync.mockRejectedValue({ code: 'ERR_REQUEST_CANCELED' });
    const invoke = jest.fn();
    await expect(revokeAppleBeforeDelete({ functions: { invoke } } as never)).rejects.toThrow(MSG_APPLE_REVOKE_CANCELED);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('code 가 없으면 실패', async () => {
    apple.signInAsync.mockResolvedValue({ authorizationCode: null });
    await expect(revokeAppleBeforeDelete({ functions: { invoke: jest.fn() } } as never)).rejects.toThrow(/Apple/);
  });

  it('함수 오류 메시지를 그대로 전달', async () => {
    apple.signInAsync.mockResolvedValue({ authorizationCode: 'C' });
    const error = Object.assign(new Error('x'), { context: { json: async () => ({ message: '현재 로그인한 Apple 계정과 달라요.' }) } });
    const invoke = jest.fn().mockResolvedValue({ data: null, error });
    await expect(revokeAppleBeforeDelete({ functions: { invoke } } as never)).rejects.toThrow('현재 로그인한 Apple 계정과 달라요.');
  });
});
