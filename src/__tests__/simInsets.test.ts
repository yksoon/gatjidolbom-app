import { parseSimInsets } from '@/lib/simInsetsParse';
import { readSimInsets } from '@/lib/simInsets';

describe('simInsets', () => {
  it('플래그 off 면 항상 null', () => {
    expect(parseSimInsets(undefined, '?simInsets=duo-outer-land')).toBeNull();
    expect(parseSimInsets('0', '?simInsets=duo-outer-land')).toBeNull();
  });
  it('네이티브/프로덕션 구현은 null', () => {
    expect(readSimInsets()).toBeNull();
  });
  it('프리셋·숫자 파싱', () => {
    expect(parseSimInsets('1', '?simInsets=duo-inner-land')).toEqual({ top: 0, right: 62, bottom: 0, left: 0 });
    expect(parseSimInsets('1', '?simInsets=duo-outer-port')).toEqual({ top: 0, right: 62, bottom: 0, left: 0 });
    expect(parseSimInsets('1', '?simInsets=1,2,3,4')).toEqual({ top: 1, right: 2, bottom: 3, left: 4 });
  });
  it('잘못된 값은 null', () => {
    expect(parseSimInsets('1', '')).toBeNull();
    expect(parseSimInsets('1', '?simInsets=foo')).toBeNull();
    expect(parseSimInsets('1', '?simInsets=1,2,3')).toBeNull();
    expect(parseSimInsets('1', '?simInsets=a,b,c,d')).toBeNull();
    expect(parseSimInsets('1', '?simInsets=-1,0,0,0')).toBeNull();
  });
});
