// iap-verify 의 순수 함수 (Deno 전용 API 미사용 -> Jest 로도 테스트한다). WebCrypto 와 최소 DER 파서만 쓴다.
//
// StoreKit 2 서명 트랜잭션(JWS, alg=ES256, header.x5c = [leaf, intermediate, root])을 검증한다.
//  1) x5c 의 루트가 Apple Root CA - G3 와 바이트 단위로 같은지(핀닝)
//  2) leaf <- intermediate <- root 서명·발급자·유효기간, Apple 전용 확장 OID
//  3) JWS 서명을 leaf 공개키로 검증
//  4) bundleId·productId 일치, 환불(revocationDate) 여부

export const BUNDLE_ID = 'com.yksoon.gatjidolbom';
export const PRODUCT_ID = 'com.yksoon.gatjidolbom.premium_lifetime';

export const MSG_IAP_INVALID = '구매 정보를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.';
export const MSG_IAP_WRONG_PRODUCT = '이 앱의 상품이 아니에요.';
export const MSG_IAP_REVOKED = '환불된 구매예요.';
export const MSG_IAP_OWNED_BY_OTHER = '이 구매는 이미 다른 계정에 연결돼 있어요.';

export class IapError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}

/** Apple Root CA - G3 (DER, base64). SHA-256 지문 63:34:3A:BF:B8:9A:6A:03:EB:B5:7E:9B:3F:5F:A7:BE:7C:4F:5C:75:6F:30:17:B3:A8:C4:88:C3:65:3E:91:79 */
export const APPLE_ROOT_CA_G3_B64 =
  'MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYDVQQDDBJBcHBsZSBSb290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqGSM49AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtfTjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySrMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gAMGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM6BgD56KyKA==';

const OID_LEAF_MARKER = '1.2.840.113635.100.6.11.1'; // Mac App Store receipt signing (StoreKit JWS 서명 인증서)
const OID_INTERMEDIATE_MARKER = '1.2.840.113635.100.6.2.1'; // Worldwide Developer Relations - G6 등

// ---------- base64 ----------
export function b64decode(s: string): Uint8Array<ArrayBuffer> {
  const std = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(std.padEnd(Math.ceil(std.length / 4) * 4, '='));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ---------- 최소 DER 파서 ----------
interface Tlv {
  tag: number;
  /** 헤더 시작 */
  start: number;
  /** 값 시작 */
  vStart: number;
  /** 값 끝(미포함) */
  end: number;
}

function readTlv(b: Uint8Array, off: number): Tlv {
  if (off + 2 > b.length) throw new Error('der');
  const tag = b[off];
  let len = b[off + 1];
  let p = off + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n < 1 || n > 4 || p + n > b.length) throw new Error('der');
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + b[p++];
  }
  if (p + len > b.length) throw new Error('der');
  return { tag, start: off, vStart: p, end: p + len };
}

function children(b: Uint8Array, t: Tlv): Tlv[] {
  const out: Tlv[] = [];
  let p = t.vStart;
  while (p < t.end) {
    const c = readTlv(b, p);
    out.push(c);
    p = c.end;
  }
  return out;
}

const slice = (b: Uint8Array, t: Tlv): Uint8Array<ArrayBuffer> => b.slice(t.start, t.end);
const value = (b: Uint8Array, t: Tlv): Uint8Array<ArrayBuffer> => b.slice(t.vStart, t.end);

function oidOf(b: Uint8Array, t: Tlv): string {
  const v = value(b, t);
  if (!v.length) return '';
  const parts: number[] = [Math.floor(v[0] / 40), v[0] % 40];
  let n = 0;
  for (let i = 1; i < v.length; i++) {
    n = n * 128 + (v[i] & 0x7f);
    if (!(v[i] & 0x80)) {
      parts.push(n);
      n = 0;
    }
  }
  return parts.join('.');
}

function timeOf(b: Uint8Array, t: Tlv): number {
  const s = new TextDecoder().decode(value(b, t));
  const m = t.tag === 0x17 ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s) : /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s);
  if (!m) throw new Error('der-time');
  let y = Number(m[1]);
  if (t.tag === 0x17) y += y >= 50 ? 1900 : 2000;
  return Date.UTC(y, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]));
}

export interface ParsedCert {
  der: Uint8Array;
  tbs: Uint8Array<ArrayBuffer>;
  sigAlgOid: string;
  signature: Uint8Array<ArrayBuffer>;
  issuer: Uint8Array;
  subject: Uint8Array;
  spki: Uint8Array<ArrayBuffer>;
  curve: 'P-256' | 'P-384' | null;
  notBefore: number;
  notAfter: number;
  extOids: string[];
}

const CURVES: Record<string, 'P-256' | 'P-384'> = { '1.2.840.10045.3.1.7': 'P-256', '1.3.132.0.34': 'P-384' };

export function parseCert(der: Uint8Array): ParsedCert {
  const cert = readTlv(der, 0);
  const [tbsT, algT, sigT] = children(der, cert);
  const tb = children(der, tbsT);
  let i = 0;
  if (tb[i].tag === 0xa0) i++; // version
  i++; // serial
  i++; // signature alg
  const issuer = tb[i++];
  const validity = children(der, tb[i++]);
  const subject = tb[i++];
  const spkiT = tb[i++];
  const spkiKids = children(der, spkiT);
  const algKids = children(der, spkiKids[0]);
  const curve = algKids[1] && algKids[1].tag === 0x06 ? (CURVES[oidOf(der, algKids[1])] ?? null) : null;
  const extOids: string[] = [];
  for (; i < tb.length; i++) {
    if (tb[i].tag !== 0xa3) continue;
    const exts = children(der, children(der, tb[i])[0]);
    for (const e of exts) extOids.push(oidOf(der, children(der, e)[0]));
  }
  const sigBits = value(der, sigT);
  return {
    der,
    tbs: slice(der, tbsT),
    sigAlgOid: oidOf(der, children(der, algT)[0]),
    signature: sigBits.slice(1), // unused-bits 바이트 제거
    issuer: slice(der, issuer),
    subject: slice(der, subject),
    spki: slice(der, spkiT),
    curve,
    notBefore: timeOf(der, validity[0]),
    notAfter: timeOf(der, validity[1]),
    extOids,
  };
}

/** DER ECDSA-Sig-Value(SEQ{INT r, INT s}) -> raw r||s (고정 길이) */
export function derSigToRaw(der: Uint8Array, size: number): Uint8Array<ArrayBuffer> {
  const seq = readTlv(der, 0);
  const [r, s] = children(der, seq);
  const out = new Uint8Array(size * 2);
  const put = (t: Tlv, at: number) => {
    let v = value(der, t);
    while (v.length > size && v[0] === 0) v = v.slice(1);
    if (v.length > size) throw new Error('sig');
    out.set(v, at + size - v.length);
  };
  put(r, 0);
  put(s, size);
  return out;
}

const eq = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

async function importKey(c: ParsedCert): Promise<CryptoKey> {
  if (!c.curve) throw new Error('curve');
  return crypto.subtle.importKey('spki', c.spki, { name: 'ECDSA', namedCurve: c.curve }, false, ['verify']);
}

/** child 인증서가 parent 의 키로 서명됐는지 */
async function verifyIssued(child: ParsedCert, parent: ParsedCert): Promise<boolean> {
  if (!eq(child.issuer, parent.subject) || !parent.curve) return false;
  const hash = child.sigAlgOid === '1.2.840.10045.4.3.3' ? 'SHA-384' : child.sigAlgOid === '1.2.840.10045.4.3.2' ? 'SHA-256' : null;
  if (!hash) return false;
  const size = parent.curve === 'P-384' ? 48 : 32;
  return crypto.subtle.verify({ name: 'ECDSA', hash }, await importKey(parent), derSigToRaw(child.signature, size), child.tbs);
}

export interface VerifyOptions {
  /** 신뢰 루트(DER). 기본은 Apple Root CA - G3. 테스트에서만 바꾼다. */
  trustedRoot?: Uint8Array;
  /** 인증서 유효기간 판정 시각(ms). 기본은 payload.signedDate, 없으면 현재. */
  at?: number;
  /** Apple 전용 확장 OID 확인 (테스트 인증서는 끈다) */
  requireAppleOids?: boolean;
}

export interface TransactionPayload {
  transactionId?: string;
  originalTransactionId?: string;
  bundleId?: string;
  productId?: string;
  purchaseDate?: number;
  revocationDate?: number;
  signedDate?: number;
  environment?: string;
  type?: string;
}

/** 서명 트랜잭션 JWS 의 체인·서명을 검증하고 payload 를 돌려준다. 실패하면 IapError. */
export async function verifySignedTransaction(jws: string, opts: VerifyOptions = {}): Promise<TransactionPayload> {
  const bad = () => new IapError('invalid_jws', MSG_IAP_INVALID, 400);
  try {
    const parts = jws.split('.');
    if (parts.length !== 3) throw bad();
    const header = JSON.parse(new TextDecoder().decode(b64decode(parts[0]))) as { alg?: string; x5c?: string[] };
    if (header.alg !== 'ES256' || !Array.isArray(header.x5c) || header.x5c.length !== 3) throw bad();
    const ders = header.x5c.map((c) => b64decode(c));
    const root = opts.trustedRoot ?? b64decode(APPLE_ROOT_CA_G3_B64);
    if (!eq(ders[2], root)) throw bad();
    const [leaf, inter, rootC] = ders.map(parseCert);
    const payload = JSON.parse(new TextDecoder().decode(b64decode(parts[1]))) as TransactionPayload;
    const at = opts.at ?? payload.signedDate ?? Date.now();
    for (const c of [leaf, inter, rootC]) if (at < c.notBefore || at > c.notAfter) throw bad();
    if (!(await verifyIssued(leaf, inter)) || !(await verifyIssued(inter, rootC)) || !(await verifyIssued(rootC, rootC))) throw bad();
    if (opts.requireAppleOids !== false && (!leaf.extOids.includes(OID_LEAF_MARKER) || !inter.extOids.includes(OID_INTERMEDIATE_MARKER))) throw bad();
    if (leaf.curve !== 'P-256') throw bad();
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await importKey(leaf), b64decode(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if (!ok) throw bad();
    return payload;
  } catch (e) {
    if (e instanceof IapError) throw e;
    throw bad();
  }
}

export interface AcceptedTransaction {
  transactionId: string;
  originalTransactionId: string;
  productId: string;
  purchasedAt: string;
  revokedAt: string | null;
}

/** payload 가 우리 앱·상품의 유효한 구매인지 확인한다. */
export function acceptTransaction(p: TransactionPayload, expected: { bundleId?: string; productId?: string } = {}): AcceptedTransaction {
  if (p.bundleId !== (expected.bundleId ?? BUNDLE_ID) || p.productId !== (expected.productId ?? PRODUCT_ID)) throw new IapError('wrong_product', MSG_IAP_WRONG_PRODUCT, 400);
  if (!p.transactionId || !p.originalTransactionId || typeof p.purchaseDate !== 'number') throw new IapError('invalid_jws', MSG_IAP_INVALID, 400);
  if (p.revocationDate) throw new IapError('revoked', MSG_IAP_REVOKED, 409);
  return {
    transactionId: String(p.transactionId),
    originalTransactionId: String(p.originalTransactionId),
    productId: p.productId,
    purchasedAt: new Date(p.purchaseDate).toISOString(),
    revokedAt: null,
  };
}
