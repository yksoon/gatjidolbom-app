/**
 * 색상 팔레트. 라이트·다크는 반드시 같은 키를 가진다(테스트로 검증).
 * 다크 원칙: 표면 단계(bg<card<cardWarm)를 분명히, 허니 액센트·세이지 완료 틴트로 색감을 살린다. 차갑지 않게 - 따뜻한 차콜/브라운 바탕 + 크림 글자 + 밝힌 세이지/산호. 순수 검정·순수 흰색 금지.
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
  /** 탭 뱃지 배경·글자(4.5:1 이상 보장, 작은 11pt 숫자용) */
  badge: string;
  onBadge: string;
  sand: string;
  /** 구성원 구분용 파스텔 (구성원 고정 순서) */
  pastelA: string;
  pastelB: string;
  pastelC: string;
  pastelD: string;
  /** 파스텔 칩 위 글자 */
  onPastel: string;
  /** 완료 카드 테두리(sageSoft 위) */
  sageLine: string;
  /** 완료 카드 수행자별 틴트(구성원 순서 A~D) */
  memberSoftA: string;
  memberSoftB: string;
  memberSoftC: string;
  memberSoftD: string;
  memberLineA: string;
  memberLineB: string;
  memberLineC: string;
  memberLineD: string;
  /** 축하·하이라이트용 허니/앰버 */
  accent: string;
  accentSoft: string;
  /** accentSoft 위 테두리 */
  accentLine: string;
  /** accent 위 글자·아이콘 */
  onAccent: string;
  /** accentSoft 위 글자 */
  accentText: string;
  /** 바텀시트·모달 뒤 어둡게 깔리는 막 */
  scrim: string;
}

export const lightColors: Palette = {
  bg: '#FBF7EF',
  card: '#FFFFFF',
  cardWarm: '#FFF4E8',
  border: '#EADFCE',
  text: '#3A3630',
  textSoft: '#746D61',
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
  badge: '#B9422F',
  onBadge: '#FFFFFF',
  sand: '#F1E8D8',
  pastelA: '#F4B3A7',
  pastelB: '#8FBBDB',
  pastelC: '#E8C26B',
  pastelD: '#9DBFA8',
  onPastel: '#3A3630',
  sageLine: '#C5D6BF',
  memberSoftA: '#FCEFEA',
  memberSoftB: '#EBF3F9',
  memberSoftC: '#FAF1DE',
  memberSoftD: '#EAF3EC',
  memberLineA: '#F0CFC6',
  memberLineB: '#C6DCEC',
  memberLineC: '#EBD7A6',
  memberLineD: '#C5D9CB',
  accent: '#E0A33A',
  accentSoft: '#FFF0D0',
  accentLine: '#EBCB8E',
  onAccent: '#3A2A08',
  accentText: '#855608',
  scrim: 'rgba(58,54,48,0.45)',
};

export const darkColors: Palette = {
  bg: '#17130F',
  card: '#2A231D',
  cardWarm: '#352C24',
  border: '#4B3F33',
  text: '#F5ECE0',
  textSoft: '#CDBFAE',
  warmGray: '#A89C8C',
  sage: '#93C9A8',
  sageDark: '#A9DABD',
  sageSoft: '#26382D',
  primary: '#93C9A8',
  primaryPress: '#7FB794',
  onPrimary: '#14231A',
  coral: '#F08A70',
  coralDark: '#F5A08A',
  coralSoft: '#432823',
  onCoral: '#2A1511',
  badge: '#F5A08A',
  onBadge: '#2A1511',
  sand: '#3A3128',
  pastelA: '#E8998A',
  pastelB: '#76AAD2',
  pastelC: '#DBB056',
  pastelD: '#86B898',
  onPastel: '#241410',
  sageLine: '#3F5C49',
  memberSoftA: '#3A2A25',
  memberSoftB: '#26303A',
  memberSoftC: '#372F1E',
  memberSoftD: '#283329',
  memberLineA: '#5A3F37',
  memberLineB: '#3D5266',
  memberLineC: '#5E4F2E',
  memberLineD: '#3F5A47',
  accent: '#E8B86A',
  accentSoft: '#3A2D1A',
  accentLine: '#6B5530',
  onAccent: '#2A1C08',
  accentText: '#F0C987',
  scrim: 'rgba(12,9,6,0.66)',
};
