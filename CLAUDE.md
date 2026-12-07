# 같이돌봄 (gatjidolbom-app)

부부 공동육아 일정 공유·기여도 확인 앱. Expo SDK 58 + Expo Router(src/app) + Zustand + Supabase.

## 식별자 (변경 금지)
앱 `같이돌봄` · `com.yksoon.gatjidolbom` · 위젯 `com.yksoon.gatjidolbom.widget` · App Group `group.com.yksoon.gatjidolbom` · Team `JJ2PDB3Q6S`

## UX 규칙
- 체크인 버튼 주변에는 광고 금지 (오늘 탭에 광고 없음). 배너는 기여도 탭 최하단 1개, free만.
- 기여도는 승패 점수판 아님: 순위/우승/경쟁 표현 금지. 분담 비율·시간대·카테고리·합의 가중치·리액션.
- 플랜 판정은 `src/utils/plan.ts` 한 곳.
- ATT 미사용: NSUserTrackingUsageDescription 금지. Edge-to-Edge: StatusBar/NavigationBar 색 강제 금지.

## 데이터
- Repository 인터페이스: Supabase(환경변수 있을 때) / LocalMock(폴백). service_role 키 금지.
- 스키마는 supabase/migrations/ 로만 변경. 모든 테이블 RLS.
- 수집 항목 변경 시 보고에 "개인정보처리방침 갱신 필요" 명시.

## 검증
`npx tsc --noEmit` · `npm test` · `npx expo export --platform web --output-dir /tmp/...` · `npx expo lint`

## 인증/동기화
- 로그인: `src/app/login.tsx`, 공간: `src/app/onboarding.tsx`, 가드: `src/lib/routeGuard.ts`. 데모(LocalMock)와 Supabase 모드 공존. 상세·원격 적용 순서는 README.
- 0003 SQL 은 `npm run verify:sql` (PGlite)로 로컬 검증. 원격 적용은 사용자 승인 후에만.

## 남은 일(TODO)
- 회원 탈퇴 시 Apple 연결 해제(Sign in with Apple token revoke) — App Store 심사 필수(가이드라인 5.1.1(v)). Apple 로그인 키 Key ID T5V3K7UAXX(.p8는 /root/.persist/secrets/, 커밋 금지), Team ID JJ2PDB3Q6S, client_id com.yksoon.gatjidolbom. 구현 방향: 로그인 시 authorizationCode 저장 또는 탈퇴 시 재인증으로 code 획득 -> Edge Function에서 client_secret(JWT) 생성 -> https://appleid.apple.com/auth/revoke 호출 -> 이후 delete_my_account.
- 웹 Apple OAuth는 Services ID 미설정으로 비활성(`EXPO_PUBLIC_AUTH_APPLE_ENABLED` 플래그 기준).
