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
| `EXPO_PUBLIC_PREVIEW_HOST` | (선택, 공개 값) Tailscale 이름 주소 예: `http://<호스트>.ts.net:8081`. 100.x IP 접속 시 WAF 차단 안내·링크에 사용 |
| `EXPO_PUBLIC_AUTH_APPLE_ENABLED` / `_KAKAO_` / `_GOOGLE_` / `_NAVER_ENABLED` | 공급자별 로그인 버튼 활성 플래그 (`true` 일 때만 진행, 아니면 안내 문구) |
| `EXPO_PUBLIC_NAVER_CLIENT_ID` | 네이버 Client ID (공개 값). Secret 은 Edge Function 시크릿 |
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

## 로그인 · 온보딩 · 실시간 동기화 (Supabase 연결 시)
Supabase 환경변수가 없으면 로그인 화면의 "로그인 없이 데모로 둘러보기"(LocalMock)만 동작한다. 데모 선택은 기기에 저장되고, 설정 탭의 "데모 종료"로 나온다.

- 화면: `src/app/login.tsx`(소셜 4종 + 이메일 접이식) · `src/app/onboarding.tsx`(공간 생성 / 초대 코드 합류) · `src/app/auth/callback.tsx`(복귀 처리) · 라우팅 가드는 `src/app/_layout.tsx` + `src/lib/routeGuard.ts`
- flowType: 네이티브·보안 컨텍스트 웹은 `pkce`, HTTP 사설 IP 웹(100.x Tailscale, 192.168.x)은 `implicit`(#access_token 해시). `src/lib/authFlow.ts`
- redirectTo: 웹 `window.location.origin + '/auth/callback'`, 네이티브 `gatjidolbom://auth/callback`
- 실시간: `src/data/realtime.ts` (space_id 필터 postgres_changes, 끊기면 지수 백오프 재구독 + 재로드)
- 클립보드: navigator.clipboard -> execCommand -> 선택 가능한 텍스트 모달 (`src/lib/clipboard.ts`)

### 원격 적용 순서 (사용자 승인 후, 비밀값은 여기 적지 않는다)
1. SQL: Supabase SQL Editor(또는 `supabase db push`)에서 `0001` -> `0002` -> `0003_auth_spaces_realtime.sql` 순서로 실행 (0003 은 멱등). 로컬 검증: `npm run verify:sql` (PGlite, 원격 접속 없음)
2. Auth 설정 (Dashboard > Authentication)
   - URL Configuration: Site URL, Redirect URLs 에 `gatjidolbom://auth/callback` 과 사용하는 웹 origin 의 `/auth/callback` (예: `http://100.x.x.x:8081/auth/callback`, 와일드카드 가능) 등록
   - Providers: Apple · Google · Kakao 켜고 각 Client ID/Secret 입력, Email 은 테스트 용도로 유지(확인 메일 켜면 가입 시 "메일함의 확인 링크" 안내)
   - 공급자 콘솔 콜백 URL: `https://accsckywjupwnustjtoc.supabase.co/auth/v1/callback` (Apple/Google/Kakao). 네이버는 `https://accsckywjupwnustjtoc.supabase.co/functions/v1/naver-auth`
3. Edge Function (네이버):
   ```bash
   supabase secrets set NAVER_CLIENT_ID=*** NAVER_CLIENT_SECRET=*** --project-ref accsckywjupwnustjtoc
   # 웹 프리뷰 origin 이 사설망이 아니면: supabase secrets set APP_REDIRECT_ORIGINS=https://your.web.origin
   supabase functions deploy naver-auth --project-ref accsckywjupwnustjtoc --no-verify-jwt
   ```
   (`supabase/config.toml` 에도 `verify_jwt = false` 로 지정돼 있다. 시크릿 미설정이면 함수는 503 + 한국어 안내 JSON 을 반환한다.)
4. 앱 환경변수(`.env`, 커밋 금지): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, 켜 둔 공급자의 `EXPO_PUBLIC_AUTH_<PROVIDER>_ENABLED=true`, 네이버는 `EXPO_PUBLIC_NAVER_CLIENT_ID`
5. Realtime 은 0003 이 publication 에 5개 테이블을 등록한다 (Dashboard > Database > Replication 에서 확인)

### 계정 삭제 정책 (delete_my_account)
본인 멤버십 삭제 -> 혼자 남은 공간은 공간째(체크인·일정·가중치 cascade) 삭제 -> 공간이 남으면 본인이 남긴 체크인 기록 삭제, 가중치의 updated_by 는 비움 -> auth.users 삭제.

## 미완 항목 (Apple 로그인)
- 회원 탈퇴 시 Apple 토큰 revoke(Sign in with Apple REST `revoke`)는 아직 구현하지 않았다. 별도 Edge Function(서버 측 client secret 필요)으로 추후 추가.
- 웹 Apple OAuth는 Services ID 미설정으로 비활성(`EXPO_PUBLIC_AUTH_APPLE_ENABLED` 플래그 기준).
