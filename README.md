# 같이돌봄

> 육아의 수고를 서로 알아주는 부부 전용 공간. 일정은 함께, 마음은 가볍게.

![같이돌봄 화면 미리보기](docs/screenshots/preview.png)

**같이돌봄**은 부부가 함께 아이를 돌보는 일정과 돌봄 분담을 한곳에서 나누는 가족 전용 iOS 앱입니다.
병원·등하원·수유·목욕 같은 돌봄 일을 둘이 같은 캘린더에서 보고, 챙긴 일은 버튼 한 번으로 "돌봤어요"라고 배우자에게 알립니다.
쌓인 기록은 누가 더 했는지 겨루는 점수판이 아니라, **언제·어떤 돌봄을·어떻게 나눠 왔는지** 돌아보는 화면으로 보여 줍니다.

- **App Store:** [같이돌봄](https://apps.apple.com/kr/app/id6843891942) — 1.0.0 출시(2026-12, 무료), 1.0.1 심사 진행 중
- **카테고리:** 라이프스타일 · 생산성
- **정책:** [개인정보처리방침·이용약관](https://yksoon.github.io/gatjidolbom/)

## 왜 만들었나
맞벌이·공동육아 부부에게 돌봄은 "누가 얼마나 했나"를 따지기 쉬운 주제입니다. 단순 횟수로 세면 새벽 수유와 낮 장보기가 같은 1회가 되고, 서로 보이지 않는 수고는 기록에서 빠집니다.
같이돌봄은 다음 세 가지를 지향합니다.

1. **함께 보는 일정** — 돌봄 일정을 한 사람이 머릿속에 들고 있지 않고 둘이 같은 화면에서 봅니다.
2. **가볍게 알리는 체크인** — 메시지를 따로 보내지 않아도 "목욕 끝났어"가 실시간으로 전해집니다.
3. **합의한 기준으로 돌아보기** — 어떤 돌봄이 더 힘든지 부부가 함께 정한 가중치로 분담을 봅니다. 순위·우승·경쟁 표현은 쓰지 않습니다.

## 이렇게 써요
1. Apple · 카카오 · 네이버 · Google · 이메일 중 하나로 가입합니다.
2. **가족 공간**을 만들고 초대 코드를 배우자에게 보냅니다. 배우자가 코드를 입력하면 둘만의 비공개 공간이 연결됩니다.
3. **캘린더**에 등원, 소아과 검진, 밤중 수유 같은 일정을 넣습니다(반복 일정 지원).
4. 하루 동안 **오늘** 탭에서 챙길 돌봄을 확인하고, 끝내면 **체크인**합니다. 한 줄 메모를 남기거나 배우자의 체크인에 "고마워" 같은 리액션을 보낼 수 있습니다.
5. 가끔 **돌봄 흐름** 탭에서 최근 30일 동안 시간대·카테고리별로 어떻게 나눠 왔는지 함께 돌아봅니다.

## 주요 기능
| 탭 · 기능 | 내용 |
| --- | --- |
| **오늘** | 지금 챙길 돌봄과 완료한 돌봄, 진행률. '다음 순서' 표시, 빠른 기록, 체크인·메모·리액션 |
| **캘린더** | 주간 캘린더와 날짜별 일정. 카테고리(수유·식사, 위생·목욕, 낮잠·재우기, 약·병원, 외출(등·하원) 등)와 반복 설정 |
| **돌봄 흐름** | 두 사람의 분담 비율, 시간대별(평일 주간·평일 저녁·야간·새벽·주말)·카테고리별 분담, 변화 한 줄 요약 |
| **함께 정한 가중치** | 야간·새벽 돌봄 ×1.5, 등하원·병원 외출 ×1.3처럼 힘든 돌봄에 무게를 더 줍니다. 부부가 함께 0.5~3.0 사이에서 조정하고, 바꾸면 돌봄 흐름에 바로 반영됩니다 |
| **알림** | 일정 알림(정시 / 10분 전)과 배우자 체크인 알림을 각각 켜고 끌 수 있습니다 |
| **실시간 동기화** | 한쪽에서 체크인·일정을 바꾸면 다른 쪽 화면에 바로 반영됩니다 |
| **설정** | 가족·구성원 호칭 변경, 초대 코드 복사, 라이트 / 다크 / 시스템 테마, 회원 탈퇴 |

## 개인정보와 광고 원칙
- 가족 공간은 초대 코드로만 들어올 수 있는 **비공개 공간**입니다. 모든 데이터는 공간 구성원만 읽을 수 있도록 DB 행 단위 보안(RLS)으로 막습니다.
- 프로필 사진은 저장하지 않습니다. 소셜 로그인은 계정 식별에 필요한 정보만 사용합니다.
- 광고는 각 탭 하단의 배너 1개뿐이며 **맞춤형 광고를 허용**하며 동의(UMP) 결과를 따릅니다. 앱 추적(ATT)은 하지 않습니다.
- 설정에서 언제든 탈퇴할 수 있고, 탈퇴하면 기록과 계정이 삭제되며 Apple 로그인 연결도 해제됩니다.

## 플랜
| | 무료 | 프리미엄 (준비 중) |
| --- | --- | --- |
| 광고 | 각 탭 하단 배너 1개 (맞춤형 허용) | 광고 제거 |
| 기록 | 최근 30일 | 아카이브 · 월간 리포트 |

프리미엄은 가족 공간 단위의 평생 이용권(비소모성 인앱결제 `premium_lifetime`)으로 구현돼 있지만 **현재는 꺼져 있습니다**(`src/config/features.ts`의 `IAP_RELEASE_ENABLED=false`). 사업자등록과 App Store 유료 앱 계약을 마친 뒤 새 빌드에서 켭니다.

---

# 개발 문서

- **스택:** Expo SDK 58 (TypeScript) · Expo Router · Zustand · Supabase(Auth · Postgres RLS · Realtime · Edge Functions) · EAS Build / Update · AdMob · expo-notifications
- **식별자(변경 금지):** `com.yksoon.gatjidolbom` · 위젯 `com.yksoon.gatjidolbom.widget` · App Group `group.com.yksoon.gatjidolbom` · Team `JJ2PDB3Q6S` · ASC App ID `6843891942`

> 작업 규칙·운영 이력·원격 설정 상세는 [CLAUDE.md](./CLAUDE.md)가 기준입니다.

## 실행
```bash
npm install
npx expo start --port 8081        # 개발 서버 (LAN/Tailscale 에서만 접속)
npm test                          # Jest
npx tsc --noEmit && npx expo lint
```
Supabase 환경변수가 없으면 LocalMock(웹 localStorage / 앱 AsyncStorage, 시드 데이터)으로 동작한다. **테스트·로컬 개발 전용**이며 앱에는 데모 진입 경로가 없다.

## 검증 (수정 후 필수)
`npx tsc --noEmit` · `npx expo lint` · `npm test` · 웹 export(`CI=1`). 전부 통과해야 커밋·배포한다. 상세는 CLAUDE.md '검증'.

## 웹 프리뷰 (포트 8081)
```bash
npm run build:web && setsid nohup npm run preview:web > /tmp/gatjidolbom-preview.log 2>&1 &
kill $(cat /tmp/gatjidolbom-preview.pid)   # 중지
```
- 접속 주소는 `http://sa6400.tail444962.ts.net:8081` (100.x IP로 접속하면 Supabase 앞단 WAF가 로그인 요청을 차단한다).
- 8081은 reset-day-app 프리뷰와 공용이다. 그쪽을 띄울 땐 이 서버를 먼저 끈다. 공개 터널·포트포워딩은 쓰지 않는다.

## 아키텍처
- `src/app/` 라우트: `(tabs)/`(오늘·캘린더·돌봄 흐름·설정) · `welcome` · `login` · `onboarding` · `auth/callback`. 부팅 분기 `src/lib/bootRoute.ts` + `routeGuard.ts`
- `src/domain/` 순수 도메인: `timeSlot`(KST 시간대), `weights`, `contribution`, `schedule`, `report`
- `src/data/` `Repository` 인터페이스 + `SupabaseRepository` + `LocalMockRepository`. `createRepository()`가 환경변수로 선택. 실시간은 `realtime.ts` + `src/lib/realtimeLifecycle.ts`(백그라운드 15초 후 해제·복귀 시 재구독)
- `src/store/` Zustand 스토어(`useApp`, `useAuth`, `usePush`, `useIap`, `useAdStatus`)
- `src/utils/plan.ts` 플랜 판정(유일한 판정 지점) · `src/config/features.ts` 출시 스위치 · `src/config/ads.ts` 광고 단위 ID
- `src/components/BannerAdSlot.native.tsx` AdMob 배너(웹 `BannerAdSlot.tsx`는 숨김)
- `src/native/` 푸시·인앱결제·위젯 브리지(네이티브 / 웹 스텁)
- `src/theme/` 라이트·다크 팔레트 — 색은 `useTheme()` 토큰으로만 쓴다
- `src/utils/ota.ts` EAS Update 상태·수동 확인

### Supabase
- 마이그레이션 `supabase/migrations/0001`~`0009` (모든 테이블 RLS). 원격은 `db push` 대신 Management API로 적용해 왔으므로 적용 전 CLAUDE.md '인프라' 확인
- Edge Functions (`supabase/functions/`)

  | 함수 | 역할 |
  | --- | --- |
  | `kakao-auth` / `naver-auth` | 카카오 SDK 토큰·네이버 OAuth → Supabase 세션 발급 |
  | `apple-revoke` | 탈퇴 시 Sign in with Apple 연결 해제 |
  | `schedule-notify` / `checkin-notify` | pg_cron·트리거로 호출되는 푸시 발송 |
  | `iap-verify` | StoreKit JWS 검증, App Store Server Notifications V2 |

  공용 코드는 `_shared/`(세션 발급·키 로딩·알림 로직). 키는 publishable / secret 키 체계(legacy JWT 키 비활성).

### 계정 삭제 (`delete_my_account`)
푸시 토큰 삭제 → Apple 연결 해제 → 본인 멤버십 삭제 → 혼자 남은 공간은 공간째 삭제 / 공간이 남으면 본인 체크인 삭제·가중치 `updated_by` 비움 → `auth.users` 삭제. 결제 기록(`iap_transactions`)은 법정 보관을 위해 사용자 연결만 끊고 남긴다.

## 환경변수 (`.env.example` 참고, `.env`는 커밋 금지)
| 키 | 용도 |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase URL · publishable 키(`sb_publishable_`). secret/service_role 키는 앱에 넣지 않는다 |
| `EXPO_PUBLIC_PREVIEW_HOST` | (선택) 웹 프리뷰 이름 주소 |
| `EXPO_PUBLIC_AUTH_APPLE_ENABLED` / `_KAKAO_` / `_GOOGLE_` / `_NAVER_ENABLED` | 로그인 공급자 버튼 활성 플래그 |
| `EXPO_PUBLIC_NAVER_CLIENT_ID` | 네이버 Client ID (공개 값). Secret은 Edge Function 시크릿 |
| `EXPO_PUBLIC_ADMOB_*` | (선택) 광고 ID 덮어쓰기. 기본 실제 ID는 app.json·`src/config/ads.ts`에 고정 |
| `EXPO_PUBLIC_DEV_TOOLS` | (선택) 프리뷰에서 개발자 검증 도구 표시 |
| `EXPO_TOKEN` | EAS (CI/비대화형) |

빌드용 값은 EAS 환경변수(preview / production)에도 등록돼 있다.

## 빌드 · 배포 (사용자 요청 시에만)
- **iOS:** `eas build --platform ios --profile production --non-interactive` — 로컬 자격증명(`credentialsSource: local`)이라 이 NAS에서만 가능. 버전은 `app.json`의 `version`, 빌드 번호는 EAS 원격 자동 증가. 제출은 ASC API 키로 `eas submit`.
- **OTA:** JS·에셋만 바뀐 경우 `eas update --channel production --environment production --message "<요약>" --non-interactive`. 런타임은 fingerprint 정책이라 네이티브 설정이 바뀌면 새 빌드가 필요하다.
- 순서: 검증 통과 → 커밋 → 배포 → `git push origin main`. 커밋 메시지는 한글.
- Android: Play 출시 전(preview APK만 운영).

## 개인정보 · 스토어
- 앱 추적(ATT) 미사용, 광고는 맞춤형 허용(UMP 동의 따름)(`NSUserTrackingUsageDescription` 없음).
- App Store 개인정보 라벨 답변표 `store/ios/app-privacy.md`, 심사 메모 `store/ios/review-notes.md`, 스토어 메타데이터 `store/ios/store.config.json`.
- 수집 항목이 바뀌면 개인정보처리방침(yksoon.github.io/gatjidolbom) 갱신이 필요하다.

## 남은 일
프리미엄 출시(사업자등록·세금 양식·유료 앱 계약), 홈 화면 위젯(App Group 등록), Android 출시 등은 [CLAUDE.md](./CLAUDE.md) '남은 일(TODO)'을 본다.
