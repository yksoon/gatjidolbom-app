# 같이돌봄 · Google Play 데이터 보안 답변표 (1.0.3, Android)

> **웹 계정 삭제 URL 반영 완료 (2026-12-13):** https://yksoon.github.io/gatjidolbom/delete-account.html — 개인정보처리방침 제6조에서도 링크(yksoon.github.io 8b8417f).
> - 그 밖의 수집 항목(AdMob 광고 ID·기기 정보·진단·상호작용, Expo 푸시 토큰, 아기 정보, 함께 완료 식별자, 처리위탁 목록)은 현행 방침에 모두 기재되어 있어 대조상 누락 없음.

기준 코드: `app.json`(AD_ID 관련 AdMob 플러그인, expo-notifications), `supabase/migrations`(0004 user_profiles, 0007 푸시, 0010 아기 정보, 0011 함께 완료 `with_user_ids`).

## 1. 수집·공유 표

| 데이터 유형 (Play 분류) | 수집 | 공유 | 선택·필수 | 목적 | 처리 주체 | 근거 |
| --- | --- | --- | --- | --- | --- | --- |
| 개인 정보 > 이름 | 예 | 아니오 | 선택 (소셜 로그인 제공 시) | 앱 기능, 계정 관리 (공간 내 표시 이름) | Supabase (수탁) | 0001 space_members, 0004 user_profiles |
| 개인 정보 > 이메일 주소 | 예 | 아니오 | 필수 (로그인) | 계정 관리, 앱 기능 | Supabase (수탁), Google LLC (인증 메일 발송, 수탁) | 0004 user_profiles.email, Gmail SMTP |
| 개인 정보 > 사용자 ID | 예 | 아니오 | 필수 | 계정 관리, 앱 기능 | Supabase (수탁) | auth.users id, 소셜 고유 ID, 로그인 방식 기록(providers) |
| 개인 정보 > 기타 개인 정보 (아기 이름·생년월일) | 예 | 아니오 | 선택 | 앱 기능 ("만난 지 N일째" 표시) | Supabase (수탁) | 0010 care_spaces.baby_name / baby_birth_date |
| **건강 정보 > 출산 예정일 (2026-12-16 추가, 재판정안)** | 예 | 아니오 | 선택 (명시적 동의 후에만 저장) | 앱 기능 | Supabase (수탁) | 예정일은 건강 관련 정보로 판정. 동의 기록·철회 시 삭제. 사용자 결정(A1) 후 확정 (`store/compliance-checklist-2026-12.md` (b)) |
| 앱 활동 > 기타 사용자 생성 콘텐츠 (일정 제목, 카테고리, 가중치) | 예 | 아니오 | 필수 (핵심 기능) | 앱 기능 | Supabase (수탁) | schedule_items, task_weights |
| 메시지 > 기타 인앱 메시지 (체크인 한 줄 메모) | 예 | 아니오 | 선택 (메모 입력 시) | 앱 기능 (돌봄 기록 공유) | Supabase (수탁) | checkin_logs 메모 |
| 앱 활동 > 기타 앱 활동 (체크인 기록, 공감 리액션, 함께 완료 구성원 ID) | 예 | 아니오 | 필수(체크인) / 선택(함께 완료) | 앱 기능, 기여도 산출 | Supabase (수탁) | checkin_logs, 0011 with_user_ids |
| 기기 또는 기타 ID > 푸시 알림 토큰 | 예 | 아니오 | 선택 (알림 허용 시) | 앱 기능 (알림 발송) | Expo (중계, 수탁), Google LLC (FCM, 수탁) | 0007 push_tokens, Expo Push Service |
| 앱 활동 > 알림 설정·발송 기록 | 예 | 아니오 | 자동 (알림 사용 시) | 앱 기능 (알림 중복 방지) | Supabase (수탁) | 0007 notification_prefs / notification_log (7일 후 삭제) |
| 기기 또는 기타 ID > 광고 ID (Android 광고 ID, AD_ID) | 예 (AdMob SDK) | 예 | 자동 수집 (SDK) | 광고 (맞춤형 광고 허용, 광고 동의 상태 따름) | Google LLC (AdMob) | app.json react-native-google-mobile-ads, src/config/ads.ts AD_REQUEST_OPTIONS = {} (2026-12-16) |
| 앱 상호작용 (광고 노출·클릭) | 예 (AdMob SDK) | 예 | 자동 수집 (SDK) | 광고 | Google LLC (AdMob) | 광고 SDK 수집 |
| 기기 정보·IP 주소 (광고 요청 시) | 예 (AdMob SDK) | 예 | 자동 수집 (SDK) | 광고, 부정 클릭 방지 | Google LLC (AdMob) | 광고 SDK 수집 |
| 앱 정보 및 성능 > 진단 (광고 SDK 진단) | 예 (AdMob SDK) | 예 | 자동 수집 (SDK) | 광고, 앱 기능 | Google LLC (AdMob) | 앱 자체 크래시 수집 SDK 없음 |
| 기기 또는 기타 ID·기기 정보 > 광고 동의 판단 정보 (UMP, 2026-12-16 추가) | 예 (EEA·영국 등 동의 화면 대상자) | 예 | 자동 수집 (SDK) | 광고 동의 관리 (법적 의무·광고 요청 제어) | Google LLC (UMP, 수탁·광고 파트너) | DEV 1b: 동의 문자열(IABTCF_*)은 기기에만 저장, 개발자 서버 미전송. 위 "기기 정보·IP"와 같은 행으로 묶어 검토 |
| 개인 정보 > 기기 언어 (푸시 토큰과 함께 저장, 2026-12-16 추가, D2 적용 후) | 예 | 아니오 | 선택 아님 (푸시 허용 시 자동 등록) | 앱 기능 (알림 문구 언어) | Supabase (수탁), Expo (중계, 수탁) | 0012 `push_tokens.locale`(ko·en·ja·es, 그 밖은 en). 푸시 토큰 삭제 시 함께 삭제. Play 가이드상 "기타 개인 정보" 또는 "기기 또는 기타 ID"로 답하고 최신 가이드와 대조 |
| 앱 활동 > 기타 앱 활동 — 돌봄 공간 시간대 (2026-12-16 추가, D1 적용 후) | 예 | 아니오 | 필수 (공간 생성 시 자동 저장) | 앱 기능 (일정·체크인 날짜 계산) | Supabase (수탁) | 0012 `care_spaces.time_zone`(기본 Asia/Seoul, 생성자 기기 시간대). 공간 삭제 시 파기 |

### 수집하지 않는 항목 (모두 "아니오")

- 위치 (정확·대략): 앱은 위치 권한을 요청하지 않음
- 연락처·주소록, 전화번호, 주소
- 사진·영상·음성·파일
- 건강·피트니스 정보: 발달·건강 기록은 없음. 단, 출산 예정일은 위 표의 "건강 정보"로 수집 "예" (2026-12-16 재판정안, A1 결정 후 확정)
- 금융 정보, 결제 정보, 구매 내역: Android 1.0.3은 인앱 결제 비활성(`IAP_RELEASE_ENABLED=false`) (확인 필요: 출시 빌드 설정 재확인)
- 검색·탐색 기록, 캘린더·연락처 접근

## 2. 전송·보안·삭제

| 질문 | 답변 |
| --- | --- |
| 전송 중 암호화 | 예 (HTTPS) |
| 사용자가 데이터 삭제를 요청할 수 있는가 | 예 |
| 앱 내 삭제 경로 | 설정 > 회원 탈퇴 (2단계 확인). 계정, 본인 체크인 기록, 혼자 남은 공간 전체 즉시 삭제. 함께 완료 기록에서는 본인 식별자만 제거 |
| 웹 삭제 요청 URL | https://yksoon.github.io/gatjidolbom/delete-account.html (앱 내: 설정 > 회원 탈퇴, 앱 밖: 이메일 요청) |
| 독립 준수 | 개인정보처리방침 URL: https://yksoon.github.io/gatjidolbom/privacy.html |
| 가족 정책 대상 | 아니오 (성인 양육자 대상, 아동 대상 앱 아님) |

## 3. 제3자 공유 정의 메모

- **처리위탁(수탁, 공유 아님으로 답함):** Supabase(인증·DB·서버 함수), Expo(푸시 중계·EAS Update), Google LLC Gmail(인증 메일), Google FCM(Android 푸시 전달).
- **제3자 공유(공유 "예"로 답함):** Google AdMob 광고 SDK가 광고 목적으로 수집하는 광고 ID·기기 정보·상호작용·진단 데이터.
- Apple 로그인(iOS 전용)과 Apple 연결 해지 항목은 Android 기본 설정에서 노출되지 않으므로 Android 표에서 제외했다. `EXPO_PUBLIC_AUTH_APPLE_ENABLED`를 Android에서 켜면 이 표를 다시 점검한다.

## 4. 코드 대조 결과

| 대조 항목 | 코드 근거 | 결과 |
| --- | --- | --- |
| AdMob 광고 ID·맞춤형 광고 허용 | app.json AdMob 플러그인, src/config/ads.ts (AD_REQUEST_OPTIONS = {}) | DEV 반영 후 재대조 필요 (2026-12-16 전환) |
| expo-notifications·푸시 토큰 | app.json 플러그인, 0007 push_tokens | 일치 |
| 아기 정보(이름·생년월일/출산 예정일) | 0010 migration (baby_birth_date 허용 범위 2000~오늘+300일) | 일치 (출산 예정일 포함) |
| 함께 완료 식별자 | 0011 checkin_logs.with_user_ids | 일치 |
| user_profiles(공급자·이메일) | 0004 migration | 일치 |
| 프로필 사진 | 수집 안 함 (방침과 일치) | 일치 |
