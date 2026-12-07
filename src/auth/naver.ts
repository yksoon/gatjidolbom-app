/** 네이버 로그인: 앱 -> 네이버 authorize -> Edge Function(naver-auth) -> 앱 /auth/callback#access_token=... */

function toB64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function makeNonce(len = 16): string {
  const a = new Uint8Array(len);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(a);
  else for (let i = 0; i < len; i++) a[i] = Math.floor(Math.random() * 256);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function encodeNaverState(redirectTo: string, nonce: string): string {
  return toB64Url(JSON.stringify({ r: redirectTo, n: nonce }));
}

export function naverFunctionUrl(supabaseUrl: string): string {
  return `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/naver-auth`;
}

export function buildNaverAuthorizeUrl(opts: { clientId: string; supabaseUrl: string; redirectTo: string; nonce: string }): string {
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: opts.clientId,
    redirect_uri: naverFunctionUrl(opts.supabaseUrl),
    state: encodeNaverState(opts.redirectTo, opts.nonce),
  });
  return `https://nid.naver.com/oauth2.0/authorize?${q}`;
}
