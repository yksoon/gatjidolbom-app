export const colors = {
  bg: '#FBF7EF',
  card: '#FFFFFF',
  cardWarm: '#FFF4E8',
  border: '#EADFCE',
  text: '#3A3630',
  textSoft: '#7A7367',
  /** 웜그레이: 비활성 아이콘·보조 텍스트 */
  warmGray: '#A39A8C',
  sage: '#7FA48A',
  sageDark: '#4F7A5F',
  sageSoft: '#E3EBDD',
  /** 주요 액션·활성 상태 (진한 세이지 그린) */
  primary: '#3D6B58',
  primaryPress: '#335A4A',
  coral: '#F28C7A',
  coralDark: '#D8604C',
  coralSoft: '#FDE5DF',
  sand: '#F1E8D8',
  /** 기여도 게이지용 파스텔 (구성원 고정 순서) */
  pastelA: '#F4B3A7',
  pastelB: '#8FBBDB',
};
export const radius = { sm: 10, md: 16, lg: 22, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
/** 터치 영역 토큰: 모든 주요 버튼은 최소 44px, 핵심 액션은 48px */
export const touch = { min: 44, comfy: 48 };
export const shadow = {
  card: { boxShadow: '0 2px 8px rgba(58,54,48,0.06)' },
  lifted: { boxShadow: '0 6px 16px rgba(61,107,88,0.18)', elevation: 4 },
} as const;
