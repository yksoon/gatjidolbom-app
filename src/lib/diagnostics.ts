import { getAppVersionLabel } from '@/utils/appVersion';
import { otaInfo } from '@/utils/ota';

export interface DiagInfo {
  label: string;
  channel?: string | null;
  runtime?: string | null;
  updateId?: string | null;
}

/** 진단 한 줄. 값이 없으면 '-', 기본 번들은 'embedded'. */
export function buildDiagnosticsLine(info: DiagInfo): string {
  const v = (x?: string | null) => (x && x.trim() ? x : '-');
  return `[diag] ${v(info.label)} channel=${v(info.channel)} runtime=${v(info.runtime)} update=${v(info.updateId)}`;
}

export function logAppDiagnostics(): void {
  try {
    const o = otaInfo();
    const update = o ? (o.updateId === '기본 번들' ? 'embedded' : o.updateId) : null;
    console.warn(
      buildDiagnosticsLine({ label: getAppVersionLabel(), channel: o?.channel, runtime: o?.runtime, updateId: update }),
    );
  } catch {}
}

export interface LayoutDiag {
  width: number; height: number;
  insets: { top: number; right: number; bottom: number; left: number };
  rail: boolean; split: boolean;
}

/** `[diag] layout win=WxH insets=t/r/b/l rail=0|1 split=0|1` (기기 식별·개인정보 없음). */
export function buildLayoutLine(d: LayoutDiag): string {
  const r = (n: number) => Math.round(n * 10) / 10;
  const { top, right, bottom, left } = d.insets;
  return `[diag] layout win=${r(d.width)}x${r(d.height)} insets=${r(top)}/${r(right)}/${r(bottom)}/${r(left)} rail=${d.rail ? 1 : 0} split=${d.split ? 1 : 0}`;
}

export function logLayoutDiagnostics(d: LayoutDiag): void {
  try { console.warn(buildLayoutLine(d)); } catch {}
}
