# 같이돌봄 (gatjidolbom-app)

부부 공동육아 일정 공유·기여도 확인 앱. Expo SDK 58 (TypeScript) · Expo Router · Zustand · Supabase.
식별자: `com.yksoon.gatjidolbom` · 위젯 `com.yksoon.gatjidolbom.widget` · App Group `group.com.yksoon.gatjidolbom` · Team `JJ2PDB3Q6S`

## 실행
```bash
npm install
npx expo start --port 8081        # 개발 서버 (LAN/Tailscale 에서만 접속)
npm test                          # Jest
npx tsc --noEmit && npx expo lint
```
Supabase 환경변수가 없으면 자동으로 LocalMock(웹 localStorage / 앱 AsyncStorage, 45일치 시드)으로 동작한다. 설정 탭의 "데모 데이터 초기화"로 시드를 되돌린다.

## 웹 프리뷰 (포트 8081)
```bash
npm run build:web && setsid nohup npm run preview:web > /tmp/gatjidolbom-preview.log 2>&1 &
# 중지
kill $(cat /tmp/gatjidolbom-preview.pid)
```
> **8081 은 reset-day-app Expo 프리뷰와 공용이다. reset-day 프리뷰를 띄울 땐 이 서버를 먼저 끌 것** (위 중지 명령). 공개 터널·포트포워딩은 쓰지 말고 LAN/Tailscale 주소로 확인한다.

## 아키텍처
- `src/app/(tabs)/` 오늘 · 캘린더 · 돌봄 흐름(contribution) · 설정
- `src/domain/` 순수 도메인: `timeSlot`(KST 시간대), `weights`(가중치 우선순위), `contribution`(기여도), `schedule`, `report`
- `src/data/` `Repository` 인터페이스 + `SupabaseRepository` + `LocalMockRepository`(+`seed`). `createRepository()` 가 env 로 선택
- `src/store/useApp.ts` Zustand 스토어(액션 후 repo 재로드), `src/utils/plan.ts` 플랜 판정(유일한 판정 지점)
- `src/native/widgetBridge.ts` 위젯용 상태 스냅샷(App Group 키 `group.com.yksoon.gatjidolbom.widget_state_v1`), 현재는 AsyncStorage 폴백
- `src/components/BannerAdSlot.tsx` AdMob 배너 슬롯(플레이스홀더, SDK 연동 지점 주석). 오늘 탭에는 광고 없음
- `supabase/migrations/0001_init_gatjidolbom.sql` 5개 테이블 + 인덱스 + RLS, `supabase/seed.sql`
- 기여도는 기본 "현재 합의 기준"(현재 task_weights 로 재계산). 체크인 시 `applied_weight` 는 스냅샷으로 저장되어 로그 배지에 표시된다.
- 플랜: free = 배너 + 최근 30일 / paid = 광고 제거 + 아카이브·월간 리포트

## 환경변수 (.env.example 참고, `.env` 는 커밋 금지)
| 키 | 용도 |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase (service_role 키 금지) |
| `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID` / `EXPO_PUBLIC_ADMOB_IOS_APP_ID` | AdMob 앱 ID |
| `EXPO_PUBLIC_ADMOB_BANNER_ANDROID` / `EXPO_PUBLIC_ADMOB_BANNER_IOS` | 배너 광고 단위 ID |
| `EXPO_TOKEN` | EAS (CI/비대화형) |

## 빌드 (실행하지 않음 — 사용자 요청 시에만)
`npm run build:android` · `npm run build:ios` (EAS, `--non-interactive`). 로컬 Xcode 빌드 금지.

## 스토어 개인정보 라벨 안내
App Store 개인정보 라벨 / Play 데이터 보안 양식에는 다음을 **수집함**으로 표시하되 **추적(tracking)에는 사용하지 않음**으로 표기한다.
- 식별자: 푸시 토큰, 광고 ID(광고 SDK 연동 시, 비맞춤형)
- 사용자 콘텐츠: 일정, 메모(체크인 한 줄 메모), 리액션
- 구매 내역 (유료 플랜 도입 시)
ATT 는 사용하지 않으므로 `NSUserTrackingUsageDescription` 을 넣지 않는다.
