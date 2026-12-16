import { t } from '@/i18n';

export interface WelcomeSlide {
  key: 'checkin' | 'reaction' | 'balance';
  title: string;
  body: string;
}

const slide = (key: WelcomeSlide['key']): WelcomeSlide => ({
  key,
  get title() { return t(`welcome.${key}_title`); },
  get body() { return t(`welcome.${key}_body`); },
});

export const WELCOME_SLIDES: WelcomeSlide[] = [slide('checkin'), slide('reaction'), slide('balance')];
