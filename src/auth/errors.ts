const HANGUL = /[가-힣]/;

/** Supabase/RPC 영문 오류를 한국어 안내로. 이미 한국어(RPC 예외 메시지)면 그대로 쓴다. */
export function mapAuthError(message: string | null | undefined): string {
  const m = (message ?? '').trim();
  if (!m) return '문제가 생겼어요. 잠시 후 다시 시도해 주세요.';
  if (HANGUL.test(m)) return m;
  const l = m.toLowerCase();
  if (l.includes('invalid login credentials')) return '이메일 또는 비밀번호가 맞지 않아요.';
  if (l.includes('email not confirmed')) return '메일함의 확인 링크를 먼저 눌러 주세요.';
  if (l.includes('already registered') || l.includes('already been registered')) return '이미 가입된 이메일이에요. 로그인해 주세요.';
  if (l.includes('password should be') || l.includes('weak password')) return '비밀번호는 6자 이상으로 적어 주세요.';
  if (l.includes('valid email') || l.includes('invalid email')) return '이메일 형식을 확인해 주세요.';
  if (l.includes('rate limit') || l.includes('too many')) return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.';
  if (l.includes('provider is not enabled') || l.includes('unsupported provider')) return '아직 이 로그인 방법이 서버에서 켜지지 않았어요.';
  if (l.includes('failed to fetch') || l.includes('network')) return '네트워크 연결을 확인해 주세요.';
  if (l.includes('not authenticated') || l.includes('jwt')) return '로그인이 필요해요. 다시 로그인해 주세요.';
  return '문제가 생겼어요. 잠시 후 다시 시도해 주세요.';
}
