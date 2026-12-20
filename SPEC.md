# SPEC — 카테고리 칩 위치 고정 (오늘 카드·타임라인·캘린더 목록, 2026-12-20 2차)

## Goal & Release Type
카테고리 칩이 시간 글자 길이(정시 "20:10" / 범위 "19:00~19:30 사이" / en·ja·es)와 상관없이 모든 카드에서 같은 자리에 오게 한다.
채택안: 칩을 **헤더 행 오른쪽 끝에 붙인다**(오른쪽 끝선 = 카드 오른쪽 안쪽 여백 = 함께/완료 열 오른쪽 끝). 시간은 왼쪽 그대로 둔다. [배포 유형: JS-OTA] (fingerprint b326f6b1/24346269 그대로, 1.0.6만, 빌드 없음)

## [UIUX] Tasks (주 담당, 1순위 호출)
1. `src/components/CardMetaRow.tsx:11-23` (공통 1곳만 고치면 CheckinCard:36·ScheduleRow:46에 함께 반영됨. 두 파일은 수정하지 않는다)
   - row: `flexDirection:'row', alignItems:'flex-start', gap:8` 유지, nowrap.
   - time: `flex:1, minWidth:48, flexShrink:1`, `numberOfLines={2}`(말줄임 금지: 시간 정보는 잘리지 않게 하고 공간이 모자라면 자기 열 안에서만 2줄로 줄바꿈), tabular-nums·색 규칙 유지.
   - chip 래퍼: `marginLeft:'auto', flexShrink:1, maxWidth:'50%', minHeight:20(time lineHeight와 같게), justifyContent:'center'`, 새 testID `card-meta-chip`. Badge `numberOfLines={1}` 유지(좁으면 라벨 말줄임, 이모지는 남김).
   - 읽기 순서(시간 → 카테고리)와 props·testID `card-meta-row` 유지. 상단 주석을 "시간(왼쪽) · 칩(오른쪽 끝 고정)"으로 고친다.
2. 타임라인 `src/app/(tabs)/index.tsx:122-128, 191`(분할 화면 '오늘 흐름' 카드, 칩 없음): 제목 시작 x를 맞춘다.
   - tlTime을 고정 폭 열로: `width = Math.round(96 * Math.min(fontScale, 1.5))`(`useWindowDimensions().fontScale`, 이 화면에서 이미 쓰는 훅이 있으면 재사용), `numberOfLines={2}`, minWidth/maxWidth 삭제. tlRow는 `alignItems:'flex-start'`로 바꾸고 아이콘·제목이 첫 줄에 맞게 정렬.
3. 금지: 상태 배지(다음 순서 / 지금 하면 좋아요)를 헤더로 옮기지 않는다(메모 줄 오른쪽 슬롯 CheckinCard:45-55 유지). 함께/완료 44pt 열(CheckinCard:58-98) 변경 금지. 문구 키 추가 없음(locales 변경 없음).
4. 캘린더 화면 `src/app/(tabs)/calendar.tsx`는 ScheduleRow를 통해 반영되므로 수정하지 않는다. 다른 곳에 카테고리 칩을 시간 뒤에 붙인 곳이 있는지 Grep(`CATEGORY_EMOJI`)으로 확인만 하고, 있으면 보고의 "후속" 칸에 적는다.

## [DESIGN] Tasks
- 호출하지 않음. 칩 모양(radius 8 사각, honey)·배지 알약형은 직전 작업 그대로.

## [DEV] Tasks (UIUX 다음, 2순위)
- `src/__tests__/cardLayout.test.tsx`만 고친다. 기존 5개 유지 + 추가:
  ① CheckinCard·ScheduleRow 모두 `card-meta-chip`이 `card-meta-row` 안에 있고, 스타일(flatten)에 `marginLeft:'auto'`가 있다.
  ② 시간 범위 일정(`window_minutes: 30`)과 정시 일정 둘 다에서 칩 래퍼 스타일이 같다(칩 위치가 시간 길이에 따라 달라지지 않음).
  ③ 시간 Text `numberOfLines === 2`, 칩 Badge `numberOfLines === 1`.
- 검증 6종: tsc · expo lint · npm test(개수 보고) · web export(/tmp, 삭제) · fingerprint ios/android hash가 b326f6b1/24346269와 같은지. SQL 없음. 수정 후 `graphify update .`.

## [DOCS] Tasks
- 해당 없음. 개인정보 항목 변경 없음(레이아웃만).

## [QA] Acceptance Criteria
1. 오늘 탭: 정시·시간 범위·다음 순서(+지금 하면 좋아요) 카드가 섞여 있어도 모든 칩의 오른쪽 끝이 같은 세로선(함께/완료 열 오른쪽 끝)에 있고, 칩이 시간 바로 뒤에 붙은 카드가 없다. 캘린더 목록(ScheduleRow)도 칩 오른쪽 끝이 같은 선(연필 아이콘 왼쪽)에 있다.
2. 320pt 폭 · 글자 1.3배 · es("entre 19:00 y 19:30 (día siguiente)")/ja/en: 시간은 잘리지 않고 자기 열 안에서만 최대 2줄, 칩은 오른쪽 위에 그대로(겹침 없음, 이모지 보임). 타임라인 제목 시작 x가 모든 행에서 같다.
3. 회귀: testID(card-meta-row, next-card, good-time-*, with-toggle-*, checkin-*, timeline-*) 유지, 상태 배지는 메모 줄 슬롯, Today 탭 광고 금지·비경쟁 문구·StatusBar 배경 강제 없음, locales diff 없음, fingerprint 불변 → JS-OTA만(빌드 지시 없음).

## 호출 순서 / 파일 겹침
UIUX(CardMetaRow.tsx, (tabs)/index.tsx) → DEV(cardLayout.test.tsx + 검증) → QA. 순차 사유: 테스트가 새 testID에 의존.
