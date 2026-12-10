# 같이돌봄 (gatjidolbom-app) Progress Tracker

- **완료 (2026-12-10, QA PASS, 커밋 987ba3a·OTA(iOS 1d6e7af5, Android 9acaed3c)·push 완료):** 자동 새로고침(자정 날짜 변경·포그라운드 복귀 최소 30초 간격·앱이 화면에 있을 때 5분 주기, single-flight 중복 방지) + 3개 탭(오늘·캘린더·돌봄 흐름) 당겨서 새로고침. 변경: src/lib/autoRefresh.ts·src/store/useToday.ts(신규), useApp.ts·_layout.tsx·ui.tsx(Screen onRefresh)·(tabs)/index·calendar·contribution, 테스트 2종(328 통과). OTA 가능(9c0a8849 동일), DB·개인정보 변동 없음. 승인 대기 없음.
- **완료 (2026-12-09, QA PASS, 커밋 32a7023·push 완료):** '체크인'→'완료', 되돌리기→'미완료'+확인창(ConfirmDialog), '단발'→'오늘만'(내부 one_off 유지), 아기 이름(선택)·생년월일/예정일 입력(설정) + 홈 '하린이와 만난 지 N일째'/D-N 문구.
- **완료 (2026-12-09 #4, 커밋 94aa556·push, production OTA iOS 07647364…/Android d153578c…):** 완료한 돌봄 카드 수행자별 배경색(memberSoft/Line A~D, 구성원 순서 기반 순환)+좌측 4pt 막대+이름 점, 상단 토글 색도 같은 순서로 통일. 변경: palettes.ts·Bars.tsx(memberIndex/memberTone)·(tabs)/index.tsx·DoneCard.tsx·theme.test.tsx. OTA 가능(9c0a8849 동일).
- **완료 (2026-12-09 #3, 커밋 3f9fffb·push, production OTA iOS 76242699…/Android fe7f84e1…):** 앱 버전 표기 하드코딩 v1.0.0 → src/utils/appVersion.ts(expoConfig.version, 빌드번호 없음; expo-constants에 nativeAppVersion 없음 → 다음 네이티브 빌드 때 expo-application 검토), CheckinCard 완료 버튼 → 오른쪽 44pt 연한 체크 원+작은 '완료'. 변경: appVersion.ts·test, settings.tsx:225, ui.tsx Soft testID, CheckinCard.tsx. OTA 가능(9c0a8849 동일).
- **완료 (2026-12-09 #2, 커밋 c213866·push, production OTA iOS c24a3060…/Android 42d5da67…):** 만난 지 표기 '15개월 8일째 (464일)'(달력 기념일·윤년 오류 수정), 가중치 → 설정 하단 접힘 영역 '함께 정한 가중치 (선택)', 돌봄 흐름 탭 가중치 카드 제거→작은 링크. 변경: babyDays.ts·BabyDaysLine·settings.tsx·contribution.tsx·테스트. OTA 가능(fingerprint 9c0a8849 동일), DB·개인정보 변동 없음.
- **배포 완료(#1):** 0010 원격 DB 적용, production OTA(iOS 481fa478… 런타임 9c0a8849=1.0.1 빌드16 / Android d5c98c2a…), 방침 privacy.html 갱신(yksoon.github.io e2f16ba).
- **다음 할 일:** ASC 개인정보 라벨·Play 데이터 보안 양식 갱신(아기 이름·생년월일), 0010 CHECK의 `current_date + 300` 가변 제약 재검토(선택), BabyDaysLine/BabyInfoCard 컴포넌트 테스트 추가.
- **로드맵 대기:** Apple 토큰 Revoke 마무리, 시크릿 로테이션, Naver/Google OAuth 프로덕션 검증, AdMob/IAP 서버 검증·홈 위젯.
