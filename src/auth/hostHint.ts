import { previewOrigin } from './errors';

/** 100.64.0.0/10 이 아닌 일반 100.x.x.x 도 WAF 에 걸리므로 100.* IPv4 전체를 대상으로 본다. */
export function isTailscaleIpHost(hostname: string | null | undefined): boolean {
  const m = /^100\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec((hostname ?? '').trim());
  return !!m && [m[1], m[2], m[3]].every((n) => Number(n) <= 255);
}

/** 같은 경로의 이름 주소 링크. env 가 없으면 null. */
export function namedAddressUrl(previewHost: string | null | undefined, pathname: string, search = ''): string | null {
  const origin = previewOrigin(previewHost);
  return origin ? `${origin}${pathname.startsWith('/') ? pathname : `/${pathname}`}${search}` : null;
}
