# SPEC — 오늘 탭 CheckinCard 상태 칩 줄바꿈 겹침 수정 (2026-12-21, 1.1.0)

## Goal & Release Type
es 'Ya pasó la hora'처럼 긴 상태 칩이 메모 링크 줄에 못 들어가면 왼쪽 열 안에서 왼쪽 정렬로 다음 줄에 내려가고 카드 높이가 늘어나게 한다.
모든 언어(ko/en/ja/es)·글자 1.3x·320pt에서 칩이 버튼 열(함께/완료 원+라벨)·메모 링크와 겹치거나 맞닿아 보이지 않게 한다. [배포 유형: JS-OTA] (1.1.0 런타임 iOS 61485f07 / Android 6ad8ff7c 전용, 1.0.6 백포트 없음)

## [DEV] Tasks (보조 — 테스트 보강만, UIUX 수정 뒤 순차)
- 작업 전 `graphify query "CheckinCard footer slot"`로 위치 확인, 수정 후 `graphify update .`.
- `__tests__/cardLayout.test.tsx` 보강: ① status passed/now 모두 슬롯 스타일에 `marginLeft:'auto'`가 없고 `flexShrink:1`·`maxWidth:'100%'`가 있음(StyleSheet.flatten) ② 칩(`time-passed-*`, `good-time-*`)과 `memo-toggle-*`가 같은 footer(flexWrap:'wrap') 부모 안, 버튼 열(`checkin-*`) 밖에 있음 ③ es/ja 로케일로 렌더해 라벨 원문이 잘리지 않음(numberOfLines 미지정 또는 ≥2).
- 동작(timeStatus·badgeCount·다음 순서 이동) 로직은 건드리지 않는다.

## [DESIGN] Tasks (주담당: gatjidolbom-uiux)
- 대상: `src/components/CheckinCard.tsx` styles `footer`·`slot`·`row`·`actions`(110~120행 부근). 필요 시 `src/components/ui.tsx` Badge는 읽기만(이미 maxWidth 100%·badgeText flexShrink 1).
- 원인: `slot`의 `marginLeft:'auto'` 때문에 줄바꿈 시 칩이 오른쪽으로 밀려 버튼 열 라벨 바로 옆에 붙음. `slot`에 폭 제한이 없어 좁은 화면·1.3x에서 왼쪽 열 밖으로 넘칠 수 있음. `row`가 `alignItems:'center'`라 왼쪽 열이 커지면 버튼이 칩 줄 높이로 내려와 맞닿아 보임.
- 수정 방향:
  1. `slot`: `marginLeft:'auto'` 제거 → `flexShrink:1, maxWidth:'100%'`(왼쪽 정렬). 한 줄에 들어가면 메모 링크 바로 뒤(columnGap 8), 안 들어가면 다음 줄 왼쪽 시작.
  2. Badge 라벨은 말줄임 금지, 1.3x·320pt에서 칩 자체가 넘치면 칩 안에서 2줄까지 허용(Badge `numberOfLines` 미지정 유지, 알약 모양이 2줄에서도 깨지지 않는지 확인; 깨지면 슬롯 전용 radius 12로 조정).
  3. 버튼 열 위치: `actions`에 `alignSelf:'flex-start'`(또는 row `alignItems:'flex-start'`)로 버튼을 제목 줄 기준 상단 고정, 칩 줄은 왼쪽 열 아래로 늘어나게. 칩이 없는 카드의 기존 균형(제목·메모 ↔ 원+라벨)이 크게 달라지면 대신 `center` 유지 + 1번만 적용하고 그 이유를 보고.
  4. 왼쪽 열 View(`flex:1, gap:6`)에 `minWidth:0` 명시(웹 flex 넘침 방지).
- 공정성/광고 체크: 칩은 상태 안내(중립 sand/sage)만, 사람별 비교 없음. 배너는 Screen 밖 그대로, 체크인 버튼 위치 이동이 배너와 인접하지 않는지 확인. 색 하드코딩 금지(useTheme 토큰).
- 같은 슬롯 점검: `today.goodTimeNow`(지금 하면 좋아요), `today.timePassed` 4개 언어 문구 길이(ja·es 최장) 및 메모 열림 상태(`today.memoClose`) 조합.

## [QA] Acceptance Criteria
1. 웹 프리뷰(390·320pt 폭)·fontScale 1.3에서 ko/en/ja/es 각각 passed·now 칩이 메모 링크와 같은 줄 또는 다음 줄 왼쪽 정렬로 표시되고, 버튼 열·라벨·메모 링크와 겹치지 않으며 카드 높이가 늘어난다(es 'Ya pasó la hora' 포함).
2. 회귀: '다음 순서' 깃발 탭 위치·칩 없는 카드의 버튼 정렬·메모 입력 열림·함께/완료 동작·badgeCount 불변, 캘린더(할 일) ScheduleRow/CardMetaRow 영향 없음. 배너 위치·광고 비침범 유지.
3. 필수 스위트: `tsc --noEmit`, `expo lint`, `npm test`(cardLayout 보강 포함), `expo export --platform web`, `fingerprint:generate` iOS=61485f07…/Android=6ad8ff7c… 일치. SQL·Edge·app.json·패키지 변경 없음.

## 배포·정책
- 개인정보 수집 항목 변동 없음(방침 갱신 불필요). 원격 SQL·Edge 없음.
- 커밋·production OTA(1.1.0 런타임만, iOS/Android)는 QA PASS 후 사용자 승인을 받아 별도 진행. 빌드 지시 없음.
