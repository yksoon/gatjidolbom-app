import React from 'react';
import { render } from '@testing-library/react-native';
import { PROVIDER_BRAND, PROVIDER_GLYPH, ProviderIcon } from '@/components/ProviderIcon';
import { PROVIDERS } from '@/auth/providers';

describe('ProviderIcon', () => {
  it('공급자별 브랜드 색·글리프 매핑', () => {
    expect(PROVIDER_BRAND.apple).toMatchObject({ bg: '#000000', fg: '#FFFFFF' });
    expect(PROVIDER_BRAND.kakao.bg).toBe('#FEE500');
    expect(PROVIDER_BRAND.naver.bg).toBe('#03C75A');
    expect(PROVIDER_BRAND.google.bg).toBe('#FFFFFF');
    expect(PROVIDER_GLYPH).toMatchObject({ apple: 'logo-apple', kakao: 'chatbubble', naver: 'N', google: 'logo-google', email: 'mail' });
  });
  it('로그인 버튼 색과 일치', () => {
    for (const p of PROVIDERS) {
      expect(PROVIDER_BRAND[p.id].bg).toBe(p.bg);
    }
  });
  it('배지 렌더', async () => {
    const { getByTestId, getByText } = await render(<ProviderIcon kind="naver" />);
    expect(getByTestId('provider-icon-naver')).toBeTruthy();
    expect(getByText('N')).toBeTruthy();
  });
});
