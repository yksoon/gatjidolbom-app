export interface SimInsets { top: number; right: number; bottom: number; left: number }

const PRESETS: Record<string, SimInsets> = {
  'duo-outer-land': { top: 0, right: 62, bottom: 0, left: 0 },
  'duo-outer-port': { top: 0, right: 62, bottom: 0, left: 0 },
  'duo-inner-land': { top: 0, right: 62, bottom: 0, left: 0 },
};

/** 웹 insets 시뮬레이션 파서. 플래그가 '1'이 아니거나 값이 잘못되면 null. */
export function parseSimInsets(flag: string | undefined, search: string): SimInsets | null {
  if (flag !== '1') return null;
  const v = new URLSearchParams(search).get('simInsets');
  if (!v) return null;
  if (PRESETS[v]) return { ...PRESETS[v] };
  const parts = v.split(',');
  if (parts.length !== 4) return null;
  const n = parts.map((x) => (x.trim() === '' ? NaN : Number(x)));
  if (n.some((x) => !Number.isFinite(x) || x < 0 || x > 400)) return null;
  return { top: n[0], right: n[1], bottom: n[2], left: n[3] };
}
