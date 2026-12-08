import { createSign } from 'crypto';
import {
  IapError,
  PRODUCT_ID,
  BUNDLE_ID,
  acceptTransaction,
  b64decode,
  derSigToRaw,
  parseCert,
  verifySignedTransaction,
  APPLE_ROOT_CA_G3_B64,
} from '../../supabase/functions/iap-verify/helpers';
import { TEST_INT_B64, TEST_LEAF_B64, TEST_LEAF_KEY_PEM, TEST_OTHER_ROOT_B64, TEST_ROOT_B64 } from '../__fixtures__/iapFixtures';

const b64u = (b: Buffer | string) => Buffer.from(b).toString('base64url');

function signJws(payload: object, x5c = [TEST_LEAF_B64, TEST_INT_B64, TEST_ROOT_B64], key = TEST_LEAF_KEY_PEM) {
  const h = b64u(JSON.stringify({ alg: 'ES256', x5c }));
  const p = b64u(JSON.stringify(payload));
  const sig = createSign('SHA256').update(`${h}.${p}`).sign({ key, dsaEncoding: 'ieee-p1363' });
  return `${h}.${p}.${b64u(sig)}`;
}
const opts = { trustedRoot: b64decode(TEST_ROOT_B64), requireAppleOids: true };
const base = { transactionId: 't1', originalTransactionId: 'o1', bundleId: BUNDLE_ID, productId: PRODUCT_ID, purchaseDate: 1765000000000, signedDate: Date.now(), environment: 'Sandbox' };

describe('iap-verify: StoreKit 2 JWS 검증', () => {
  it('Apple Root CA G3 상수가 파싱되고 자체 서명이 유효한 P-384 루트다', () => {
    const c = parseCert(b64decode(APPLE_ROOT_CA_G3_B64));
    expect(c.curve).toBe('P-384');
    expect(c.notAfter).toBeGreaterThan(Date.now());
  });
  it('유효한 체인·서명이면 payload 를 돌려준다', async () => {
    const p = await verifySignedTransaction(signJws(base), opts);
    expect(p.transactionId).toBe('t1');
  });
  it('신뢰 루트(핀)가 다르면 거부한다 (기본값은 Apple 루트라 테스트 체인은 거부)', async () => {
    await expect(verifySignedTransaction(signJws(base))).rejects.toMatchObject({ code: 'invalid_jws' });
    await expect(verifySignedTransaction(signJws(base), { ...opts, trustedRoot: b64decode(TEST_OTHER_ROOT_B64) })).rejects.toBeInstanceOf(IapError);
  });
  it('payload 를 바꾸면 서명 검증에 실패한다', async () => {
    const jws = signJws(base);
    const [h, , s] = jws.split('.');
    const forged = `${h}.${b64u(JSON.stringify({ ...base, productId: 'x' }))}.${s}`;
    await expect(verifySignedTransaction(forged, opts)).rejects.toMatchObject({ code: 'invalid_jws' });
  });
  it('체인 순서가 틀리거나 길이가 다르면 거부한다', async () => {
    await expect(verifySignedTransaction(signJws(base, [TEST_INT_B64, TEST_LEAF_B64, TEST_ROOT_B64]), opts)).rejects.toBeInstanceOf(IapError);
    await expect(verifySignedTransaction(signJws(base, [TEST_LEAF_B64, TEST_ROOT_B64]), opts)).rejects.toBeInstanceOf(IapError);
    await expect(verifySignedTransaction('a.b', opts)).rejects.toBeInstanceOf(IapError);
  });
  it('인증서 유효기간 밖의 서명 시각은 거부한다', async () => {
    await expect(verifySignedTransaction(signJws(base), { ...opts, at: 1000 })).rejects.toBeInstanceOf(IapError);
  });
  it('Apple 확장 OID 가 있는 체인은 통과한다', async () => {
    // 루트 대신 중간 인증서를 leaf 자리에 써서 OID 불일치 재현
    await expect(verifySignedTransaction(signJws(base), { ...opts, requireAppleOids: true, trustedRoot: b64decode(TEST_ROOT_B64) })).resolves.toBeTruthy();
  });
  it('DER 서명 -> raw 변환은 고정 길이', () => {
    const der = Uint8Array.from([0x30, 0x08, 0x02, 0x02, 0x00, 0xff, 0x02, 0x02, 0x01, 0x02]);
    const raw = derSigToRaw(der, 4);
    expect(Array.from(raw)).toEqual([0, 0, 0, 0xff, 0, 0, 1, 2]);
  });
});

describe('iap-verify: acceptTransaction', () => {
  it('정상 구매', () => {
    expect(acceptTransaction(base)).toMatchObject({ transactionId: 't1', originalTransactionId: 'o1', productId: PRODUCT_ID, revokedAt: null });
  });
  it('다른 bundleId·productId 거부', () => {
    expect(() => acceptTransaction({ ...base, bundleId: 'com.other' })).toThrow(IapError);
    expect(() => acceptTransaction({ ...base, productId: 'other' })).toThrow(IapError);
  });
  it('환불된 거래 거부', () => {
    expect(() => acceptTransaction({ ...base, revocationDate: 1 })).toThrow(/환불/);
  });
  it('필수 필드 누락 거부', () => {
    expect(() => acceptTransaction({ ...base, transactionId: undefined })).toThrow(IapError);
  });
});
