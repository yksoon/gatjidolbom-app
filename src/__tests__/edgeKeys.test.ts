import { pickFromKeyDict, resolvePublishableKey, resolveServiceKey } from '../../supabase/functions/_shared/keys';

const env = (o: Record<string, string>) => (k: string) => o[k];

describe('edge function key 선택', () => {
  it('새 secret 키 사전을 legacy env 보다 우선한다', () => {
    const get = env({ SUPABASE_SECRET_KEYS: '{"default":"sb_secret_new"}', SUPABASE_SERVICE_ROLE_KEY: 'legacy' });
    expect(resolveServiceKey(get)).toBe('sb_secret_new');
  });
  it("'default' 가 없으면 첫 번째 값을 쓴다", () => {
    expect(pickFromKeyDict('{"server_rotated":"sb_secret_a","x":"b"}')).toBe('sb_secret_a');
  });
  it('새 키가 없거나 깨졌으면 legacy env 로 폴백한다', () => {
    expect(resolveServiceKey(env({ SUPABASE_SERVICE_ROLE_KEY: 'legacy' }))).toBe('legacy');
    expect(resolveServiceKey(env({ SUPABASE_SECRET_KEYS: 'not-json', SUPABASE_SERVICE_ROLE_KEY: 'legacy' }))).toBe('legacy');
    expect(resolveServiceKey(env({ SUPABASE_SECRET_KEYS: '{}', SUPABASE_SERVICE_ROLE_KEY: 'legacy' }))).toBe('legacy');
  });
  it('publishable 도 같은 규칙', () => {
    expect(resolvePublishableKey(env({ SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_x"}', SUPABASE_ANON_KEY: 'a' }))).toBe('sb_publishable_x');
    expect(resolvePublishableKey(env({ SUPABASE_ANON_KEY: 'a' }))).toBe('a');
  });
  it('아무 키도 없으면 undefined', () => {
    expect(resolveServiceKey(env({}))).toBeUndefined();
    expect(resolvePublishableKey(env({}))).toBeUndefined();
  });
});
