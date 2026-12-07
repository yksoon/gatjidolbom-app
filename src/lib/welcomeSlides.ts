export interface WelcomeSlide {
  key: 'checkin' | 'reaction' | 'balance';
  title: string;
  body: string;
}

export const WELCOME_SLIDES: WelcomeSlide[] = [
  { key: 'checkin', title: '새벽 3시의 수유도, 아침 등원도', body: '누가 챙겼는지 한 번의 탭으로 남겨요.' },
  { key: 'reaction', title: '고마움은 말보다 먼저', body: '서로의 기록에 💛 고마워, 👏 최고, 🌙 야간 수고했어를 건네요.' },
  { key: 'balance', title: '숫자 대결 말고, 우리의 흐름', body: '시간대와 함께 정한 가중치로 돌봄의 균형을 다정하게 살펴봐요.' },
];
