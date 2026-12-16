# 원격 작업 목록 (iOS 1.0.0 출시) — 모두 사용자 확인 후 실행

저장소 안 작업은 끝났다. 아래는 원격에 영향을 주므로 하나씩 확인받고 진행한다. 값(키·비밀번호)은 이 문서에 적지 않는다. 프로젝트 ref `accsckywjupwnustjtoc`.
- Supabase 토큰: `/root/.persist/secrets/supabase-access-token.txt` (경로만)
- Apple 로그인 키(.p8): `/root/.persist/secrets/AuthKey_T5V3K7UAXX.p8` (Key ID T5V3K7UAXX, Team JJ2PDB3Q6S, client_id com.yksoon.gatjidolbom)

## 0. 먼저 확인 (읽기 전용)
- 현재 Auth 설정 조회(`GET /v1/projects/{ref}/config/auth`)로 `site_url`, `uri_allow_list` 기록 -> 아래 1번에서 기존 값을 지우지 않는다.
- `npx supabase secrets list --project-ref accsckywjupwnustjtoc` 로 기존 시크릿 이름 확인(값 출력 금지).

## 1. Supabase Auth: site_url / redirect
목표: 출시 후에도 NAS 프리뷰(`http://sa6400.tail444962.ts.net:8081`)가 계속 로그인된다.
- `site_url` = `https://yksoon.github.io/gatjidolbom/` (이메일 확인 링크의 기본 도착지). 
- `uri_allow_list`는 **추가만** 한다(기존 항목 유지). 최종에 다음이 모두 포함돼야 한다.
  - `gatjidolbom://auth/callback` (앱 스킴)
  - `http://sa6400.tail444962.ts.net:8081/**` (NAS 프리뷰, 반드시 ts.net 이름. 100.x IP 금지)
  - `https://sa6400.tail444962.ts.net/**` (기존에 있었다면 유지)
  - `https://yksoon.github.io/gatjidolbom/**`
- 적용 후 확인: 프리뷰에서 이메일 로그인, iOS 앱에서 이메일 가입 확인 메일 링크가 열리는지.
- 이메일 확인 메일의 기본 SMTP 시간당 2통 제한 -> 심사 전 커스텀 SMTP 권장(데모 계정은 아래 5번처럼 미리 확인된 상태로 만든다).

## 2. Edge Function 시크릿
```
# 새 함수(apple-revoke)
npx supabase secrets set --project-ref accsckywjupwnustjtoc \
  APPLE_KEY_ID=T5V3K7UAXX \
  APPLE_PRIVATE_KEY="$(cat /root/.persist/secrets/AuthKey_T5V3K7UAXX.p8)"
# 선택(기본값이 이미 같음): APPLE_TEAM_ID=JJ2PDB3Q6S APPLE_CLIENT_ID=com.yksoon.gatjidolbom

# 기존 값 + 출시 origin. secrets set 은 덮어쓰기라서 세 값을 모두 넣는다.
npx supabase secrets set --project-ref accsckywjupwnustjtoc \
  APP_REDIRECT_ORIGINS="http://sa6400.tail444962.ts.net:8081,https://sa6400.tail444962.ts.net,https://yksoon.github.io"
```
- 함수가 쓰는 시크릿 이름: `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`(필수) / `APPLE_TEAM_ID`, `APPLE_CLIENT_ID`(선택) / 기본 주입 `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
- 기존: `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`, `NOTIFY_CRON_SECRET` 유지.

## 3. Edge Function 배포
```
npx supabase functions deploy apple-revoke --no-verify-jwt --use-api --yes --project-ref accsckywjupwnustjtoc
```
- `naver-auth`는 `APP_REDIRECT_ORIGINS` 변경만으로 충분(코드 변경 없음, 재배포 불필요).
- 확인: 토큰 없이 호출하면 401(`unauthorized`), 이메일 사용자 JWT 로 호출하면 400(`not_apple_user`). 실제 해제는 Apple 실기기 계정 탈퇴로 확인(점검표 A).

## 4. 마이그레이션
- [완료 2026-12-08] 0008_lock_plan_columns 적용: authenticated 는 care_spaces.name 만 update 가능. plan 컬럼은 서버 측에서만 변경.
- 참고: 클라이언트가 `plan_tier`를 직접 바꿀 수 있는 컬럼 권한은 결제 도입 전까지 회수되지 않았다. 출시 빌드는 플랜 전환 UI 를 숨기지만, 서버 측 회수는 별도 결정 사항(결제 도입 때 함께 해도 됨).

## 5. 심사용 데모 계정
- 이메일 사용자 1개를 확인 완료 상태로 생성(관리 API `admin.createUser` + `email_confirm: true`), 비밀번호는 출시용으로 새로 만들어 ASC 에만 입력(문서·저장소 금지).
- 앱에서 로그인해 공간 생성 + 샘플 일정 몇 개 + 체크인 몇 건 입력, 배우자 역할의 두 번째 구성원은 선택.
- `store/ios/review-notes.md`의 Demo account 칸을 ASC 에 채운다.

## 6. 소셜 로그인 출시 설정 (콘솔)
- Google OAuth 앱 프로덕션 게시, 네이버 서비스 URL `https://yksoon.github.io/gatjidolbom/` 로 변경·검수 요청(그 전에는 테스터만 가능), 카카오 비즈 앱 최종 점검.
- 네이버 PC 웹 URL 을 바꾸면 NAS 프리뷰에서 네이버 로그인이 막힐 수 있다(프리뷰 확인이 더 필요하면 테스트 환경 URL 을 함께 둘 수 있는지 확인).

## 7. 정책 페이지
- https://yksoon.github.io/gatjidolbom/privacy.html, terms.html 이 공개돼 있고 `app-privacy.md`의 갱신 항목(Apple 연결 해제 처리, 광고 SDK 데이터, 푸시 토큰, 처리위탁)이 반영됐는지 확인(web-docs-ops 담당).

## 8. 빌드와 제출 (iOS, 이 NAS에서만 가능: 로컬 자격증명)
```
npx tsc --noEmit && npx expo lint && npm test
npx expo-updates fingerprint:generate --platform ios   # 새 런타임 해시 기록
eas build --platform ios --profile production --non-interactive
```
- 제출: eas.json submit 에 ascApiKeyPath/Id/IssuerId 를 **임시로** 넣고 `eas submit --platform ios --profile production --latest --non-interactive` 후 `git checkout eas.json` (키 경로는 `/root/.persist/secrets/`, 커밋 금지). eas.json 의 `metadataPath` 줄은 유지해야 하므로 되돌릴 때 그 줄이 사라지지 않게 임시 수정만 되돌린다.
- **iOS 심사 제출 기본값 = 자동 출시**: 버전 `releaseType`은 항상 `AFTER_APPROVAL`(심사 승인 후 자동 출시)로 둔다. 제출 전/후 ASC API `PATCH /v1/appStoreVersions/{id}` 로 `attributes.releaseType = AFTER_APPROVAL` 설정(WAITING_FOR_REVIEW 상태에서도 가능, 1.0.6에서 확인). MANUAL 로 두지 않는다.
- 메타데이터 업로드(ASC 에 실제 반영): `eas metadata:lint` 통과 확인 후 `eas metadata:push --profile production` — 앱 정보를 덮어쓰므로 ASC 에서 이미 입력한 값이 있으면 먼저 `eas metadata:pull` 로 비교.
- ASC 에서 직접 입력: 연락처(이름·전화·이메일), 데모 계정, 앱 개인정보 보호(app-privacy.md), 연령 등급 질문지, 가격(무료), 스크린샷, 빌드 선택, 수출 규정(암호화 없음, 이미 설정됨).
- 심사 제출은 나중에 사용자가 결정.

## 9. NAS 프리뷰 유지
- 프리뷰 주소는 항상 `http://sa6400.tail444962.ts.net:8081`. 1번에서 allow list 를 지우지 말 것, `APP_REDIRECT_ORIGINS` 에 ts.net 두 항목 유지.
- 출시 변경으로 프리뷰 화면의 "개발자 검증"(플랜 전환) 카드가 숨겨진다. 프리뷰에서 플랜 전환을 계속 쓰려면 프리뷰 빌드 환경에 `EXPO_PUBLIC_DEV_TOOLS=true` 를 넣고 다시 export 한다(.env 는 에이전트가 수정하지 않음).
