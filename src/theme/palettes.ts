/**
 * 색상 팔레트. 라이트·다크는 반드시 같은 키를 가진다(테스트로 검증).
 * 다크 원칙: 차갑지 않게 - 따뜻한 차콜/브라운 바탕 + 크림 글자 + 밝힌 세이지/산호. 순수 검정·순수 흰색 금지.
 * on* 토큰은 해당 색(primary/coral/coralDark) 위에 올리는 글자·아이콘 색.
 */
export interface Palette {
  bg: string;
  card: string;
  cardWarm: string;
  border: string;
  text: string;
  textSoft: string;
  /** 웜그레이: 비활성 아이콘·보조 텍스트 */
  warmGray: string;
  sage: string;
  sageDark: string;
  sageSoft: string;
  /** 주요 액션·활성 상태 */
  primary: string;
  primaryPress: string;
  /** primary 위 글자·아이콘 */
  onPrimary: string;
  coral: string;
  coralDark: string;
  coralSoft: string;
  /** coral / coralDark(위험 버튼) 위 글자·아이콘 */
  onCoral: string;
  sand: string;
  /** 기여도 게이지용 파스텔 (구성원 고정 순서) */
  pastelA: string;
  pastelB: string;
  pastelC: string;
  pastelD: string;
  /** 파스텔 게이지 위 글자 */
  onPastel: string;
  /** 바텀시트·모달 뒤 어둡게 깔리는 막 */
  scrim: string;
}

export const lightColors: Palette = {
  bg: '#FBF7EF',
  card: '#FFFFFF',
  cardWarm: '#FFF4E8',
  border: '#EADFCE',
  text: '#3A3630',
  textSoft: '#7A7367',
  warmGray: '#A39A8C',
  sage: '#7FA48A',
  sageDark: '#4F7A5F',
  sageSoft: '#E3EBDD',
  primary: '#3D6B58',
  primaryPress: '#335A4A',
  onPrimary: '#FFFFFF',
  coral: '#F28C7A',
  coralDark: '#D8604C',
  coralSoft: '#FDE5DF',
  onCoral: '#FFFFFF',
  sand: '#F1E8D8',
  pastelA: '#F4B3A7',
  pastelB: '#8FBBDB',
  pastelC: '#E8C26B',
  pastelD: '#9DBFA8',
  onPastel: '#3A3630',
  scrim: 'rgba(58,54,48,0.45)',
};

export const darkColors: Palette = {
  bg: '#1C1814',
  card: '#26211C',
  cardWarm: '#2E2721',
  border: '#3A322A',
  text: '#F3EADF',
  textSoft: '#C4B8A8',
  warmGray: '#9A8F80',
  sage: '#8DBFA2',
  sageDark: '#A9D1B8',
  sageSoft: '#2F3A31',
  primary: '#8DBFA2',
  primaryPress: '#79AB8E',
  onPrimary: '#16241C',
  coral: '#E9876F',
  coralDark: '#F2A08C',
  coralSoft: '#3D2A25',
  onCoral: '#2A1511',
  sand: '#332B23',
  pastelA: '#D9988B',
  pastelB: '#7FA6C0',
  pastelC: '#C9A35A',
  pastelD: '#7FA38C',
  onPastel: '#241410',
  scrim: 'rgba(12,9,6,0.66)',
};
