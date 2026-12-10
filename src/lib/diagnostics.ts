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
