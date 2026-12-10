import { AppState } from 'react-native';
import { attachAppBadge } from '@/lib/appBadge';

describe('attachAppBadge', () => {
  let handler: ((s: string) => void) | null = null;
  const remove = jest.fn();
  beforeEach(() => {
    handler = null;
    remove.mockClear();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, h: (s: string) => void) => {
      handler = h;
      return { remove };
    }) as never);
  });
  afterEach(() => jest.restoreAllMocks());

  it('값이 바뀔 때만 apply', () => {
    let n = 3;
    const apply = jest.fn();
    const b = attachAppBadge({ getCount: () => n, apply });
    expect(apply).toHaveBeenCalledTimes(1);
    b.update();
    expect(apply).toHaveBeenCalledTimes(1);
    n = 2;
    b.update();
    expect(apply).toHaveBeenLastCalledWith(2);
    expect(apply).toHaveBeenCalledTimes(2);
  });
  it('background 진입 시 강제 적용', () => {
    const apply = jest.fn();
    attachAppBadge({ getCount: () => 1, apply });
    handler?.('background');
    expect(apply).toHaveBeenCalledTimes(2);
  });
  it('detach 후 무호출', () => {
    const apply = jest.fn();
    const b = attachAppBadge({ getCount: () => 1, apply });
    b.detach();
    b.update();
    handler?.('active');
    expect(apply).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalled();
  });
});
