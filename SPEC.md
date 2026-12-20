# SPEC — 돌봄 카드 라벨 정렬 정리 (2026-12-20)

## Goal & Release Type
오늘 탭 "지금 챙길 돌봄" 카드가 상태(다음 순서/지금 하면 좋아요/일반)와 관계없이 같은 행 골격(헤더 1줄·제목·푸터)을 갖도록 정렬을 다시 잡는다.
같은 메타 행을 캘린더 ScheduleRow·분할 타임라인에도 적용해 시간·칩 기준선을 통일한다. [배포 유형: JS-OTA] (1.0.6 런타임만, 백포트 없음, SQL·Edge·app.json 변경 없음)

## [UIUX] Tasks (1순위, gatjidolbom-uiux)
- 원인: `src/components/CheckinCard.tsx:37-42` meta 행이 `flexWrap:'wrap'`이고 상태 배지가 시간과 칩 사이에 들어감. 시간 폭이 가변적(`formatWindow`이 `13:00~14:00 사이`, es `entre 19:00 y 20:00`). 우측 '함께'(:50-66, 알약 안에 글자)와 '완료'(:68-84, 원 + 아래 글자) 구조가 달라 중심이 어긋남.
- 신규 `src/components/CardMetaRow.tsx`: `CardMetaRow({ time, category, emphasized?, testID? })` 한 줄 = [시간 Text: `fontVariant:['tabular-nums']`, `minWidth:48`, `numberOfLines={1}`, 줄지 않음] + [카테고리 Badge tone honey, `flexShrink:1`, 한 줄 말줄임]. `flexWrap:'nowrap'`, `alignItems:'center'`, gap 8. 상태 배지는 이 행에 넣지 않는다.
- `src/components/ui.tsx:83-95` Badge: 선택 prop `numberOfLines?: number`만 추가(기본값은 현재 동작). 기존 시그니처·tone은 유지.
- CheckinCard 골격 재배치 (props·testID `next-card`/`checkin-*`/`with-toggle-*`/`memo-toggle-*`/`note-*`/`good-time-*`는 그대로):
  1) 헤더 = `CardMetaRow`를 카드 **전체 폭**으로 둔다(우측 액션 열 밖). 좁은 화면에서도 시간과 칩이 한 줄에 들어가게 하기 위함.
  2) 본문 행 = 왼쪽 [제목 → 푸터] / 오른쪽 [액션 열], `alignItems:'center'`.
  3) 푸터 = [메모 링크] + `marginLeft:'auto'` 상태 슬롯. 슬롯 우선순위: 다음 순서 배지(accent, flag) > 지금 하면 좋아요(sage). 둘 다면 '다음 순서'는 전체 배지, '지금 하면 좋아요'는 아이콘만 있는 원형 배지로 줄인다(testID `good-time-*` 유지, `accessibilityLabel=t('today.goodTimeNow')`). 푸터 줄바꿈은 허용(아래로만 늘어나고 헤더·제목 기준선은 그대로).
  4) 액션 열: '함께'와 '완료'를 같은 틀로 맞춘다 = 44pt 원(함께: people 아이콘이나 구성원 점 / 완료: 체크) + 아래 12pt 라벨(`numberOfLines={1}`). 래퍼는 `flexDirection:'row', alignItems:'flex-start', gap:8`, 각 버튼 `alignItems:'center', width:56`. 함께 후보가 없으면 완료만 같은 자리(오른쪽 끝)에 둔다.
- `src/components/ScheduleRow.tsx:44-52`: 시간 단독 줄 + 칩 묶음 → `CardMetaRow`(시간 + 카테고리) / 제목 / 반복·오늘만 배지와 DoneWhoLine 순서로 바꾼다. testID `edit-*`·`active-*`와 탭 영역은 유지.
- `src/app/(tabs)/index.tsx:122-128` 타임라인 `tlTime` 스타일(파일 하단 makeStyles)에 tabular-nums·minWidth 48만 추가(구조는 바꾸지 않음).
- 새 문구 키는 없다. 추가하게 되면 locales 4종(ko/en/ja/es)을 함께 맞춘다.

## [DESIGN] Tasks (2순위, UIUX 이후 순차 진행. 같은 파일을 만짐)
- 대상: `CardMetaRow.tsx`, `CheckinCard.tsx` makeStyles(:93-111), `ScheduleRow.tsx` makeStyles(:64-73), `ui.tsx` badge 스타일(:231-232).
- 시간 색: 다음 순서 카드 = primary, 일반 = textSoft, 캘린더 = primary(현재 유지). 굵기·크기는 15/800으로 통일. 제목은 오늘 18, 캘린더 17 유지.
- 카테고리 칩(honey)과 상태 배지(accent/sage)가 모양으로도 구분되게 한다(상태 배지는 아이콘 + 좀 더 진한 채움). 푸터 배지 높이를 메모 링크 minHeight 28과 맞춘다.
- 액션 원 2개의 크기·테두리 두께(1.5)·라벨 색(textSoft)·글자 크기를 같게 한다. 함께 ON = sageSoft/sageLine. 색은 `useTheme()` 토큰만 쓰고 다크 대비 4.5:1을 지킨다.
- 체크: 광고는 이 카드 주변에 넣지 않는다(Today 배너는 Screen banner 위치 그대로). 비교·경쟁 문구 없음. StatusBar 색 강제 없음.

## [DEV] Tasks (3순위, DESIGN 이후 진행. 테스트만)
- 신규 `src/__tests__/cardLayout.test.tsx`: CheckinCard 렌더 3종(일반 / isNext / isNext+inWindow)에서 `CardMetaRow` testID가 정확히 1개인지, 상태 배지가 메타 행 밖(푸터)에 있는지, `good-time-*`·`next-card`·`with-toggle-*` 존재, ScheduleRow도 `CardMetaRow`를 쓰는지 검증.
- 기존 `store.test.tsx:146-160, 212-228`, `scheduleEdit.test.tsx:55-70`이 계속 통과해야 한다. 검증 4종 실행 + `fingerprint:generate --platform ios` = b326f6b1 / android = 24346269 확인.

## [QA] Acceptance Criteria
1. 골격 일관성: 웹 프리뷰(402pt·320pt 폭)에서 다음 순서 카드와 일반 카드 모두 헤더 1줄(시간 + 칩)·제목·푸터 순서이고, 시간 시작점·칩 시작점(HH:mm 항목끼리)·제목 왼쪽 기준선이 카드끼리 맞는다. 함께/완료 원의 세로 중심이 같다.
2. 극한 조건: 글자 1.3배, en/ja/es, 시간 범위 일정(es `entre .. y ..`)에서 헤더가 줄바꿈되지 않고(칩 말줄임) 겹침이 없으며, 터치 영역 44pt 이상을 유지한다. 라이트/다크 모두 확인.
3. 회귀: tsc·lint·npm test(기존 560 + 신규)·web export 통과, testID·props 변화 없음, 캘린더 수정 진입 탭과 토글이 겹치지 않음, Today 탭 광고 위치와 fingerprint(b326f6b1/24346269)가 그대로.
