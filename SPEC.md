# SPEC: 오늘 탭 '시간 지났어요' 칩 + '다음 순서' 깃발 이동 (2026-12-21)

## Goal & Release Type
끝 시각이 지난 미완료 일정에 중립 톤 '시간 지났어요' 칩을 달고, '다음 순서' 깃발은 아직 시간이 남은 첫 미완료 항목으로 옮긴다.
[배포 유형: JS-OTA] 네이티브·app.json·package.json 변경 없음. fingerprint 1.1.0 런타임(iOS 61485f07 / Android 6ad8ff7c) 불변이어야 함. 신기능이라 1.1.0(N) 전용, 1.0.6 백포트 없음. 빌드 지시 없음. SQL·Edge 없음. 개인정보 수집 항목 변동 없음.

## [DEV] Tasks (gatjidolbom-dev, 1순위) — 작업 전 graphify query/explain, 수정 후 graphify update .
1. `src/domain/timeWindow.ts`에 추가(기존 `isInWindow`·`windowEnd` 동작 불변):
   `export type TimeStatus = 'upcoming' | 'now' | 'passed'`
   `timeStatus(item, nowHHmm)`: s = scheduled_time.slice(0,5)
   - `s > now` → 'upcoming' (자정 넘김 창의 새벽 구간도 오늘 회차는 아직 시작 전이므로 upcoming)
   - 창 있음: `isInWindow` → 'now', 아니면 'passed' (창 끝 시각 정각부터 passed, isInWindow 경계와 동일)
   - 창 없음(단일 시각): `s === now` → 'now'(그 1분만 '지금 하면 좋아요'), `s < now` → 'passed'. 기본 창 길이는 만들지 않는다.
   불변식: now 개수 + passed 개수 == `badgeCount`(시작 ≤ now인 미완료 수). badge.ts는 수정 금지.
2. `src/domain/today.ts` `splitToday(items, logs, key, nowHHmm?)`: nowHHmm 없으면 기존(첫 미완료). 있으면 `nextId = pending.find(i => timeStatus(i, now) !== 'passed')?.id ?? null`. **모두 passed면 nextId = null(깃발 없음)**, 정렬·pending 순서는 그대로(지난 항목도 제자리). badge.ts의 splitToday 호출은 인자 그대로.
3. `src/app/(tabs)/index.tsx`: `useMemo(() => splitToday(schedule, logs, key, nowHHmm), [schedule, logs, key, nowHHmm])`. CheckinCard에 `inWindow` 대신 `status={timeStatus(it, nowHHmm)}` 전달(inWindow prop 제거 또는 status로 대체, 테스트 갱신). 분할 타임라인(:129)도 status 기준: now → 기존 tlNow, passed → `timeline-passed-${id}` 텍스트(today.timePassed). 갱신은 기존 `useNowHHmm`(분 경계 + 포그라운드 복귀)로 충분, 새 타이머 금지.
4. `src/components/CheckinCard.tsx`: 메모 줄 오른쪽 `slot`에 status==='now' → 기존 sage 배지, 'passed' → `<Badge tone="sand" icon="hourglass-outline" label={t('today.timePassed')} testID={`time-passed-${id}`} />`. 두 칩은 상호 배타.
5. i18n `today.timePassed` 4종 모두: ko "시간 지났어요" / en "Time passed" / ja "時間が過ぎました" / es "Ya pasó la hora". '지연·놓침·late·missed·遅れ' 계열 금지.
6. 테스트(`__tests__/timeWindow.test.ts`·`ux.test.ts`·`cardLayout.test.tsx`): timeStatus 경계(창 13:00~14:00: 12:59 upcoming / 13:00 now / 14:00 passed, 단일 20:30: 20:29/20:30/20:31, 자정 넘김 23:30+45분: 00:10 upcoming·23:45 now), nextId 이동(아침 07:30+45 / 점심 12:00, now 09:44 → 점심), 모두 passed → null, nowHHmm 생략 시 기존 결과, 불변식(now+passed == badgeCount) 무작위 시각 몇 개, i18n 4 로케일 키 존재.
- 완료 조건: `npx tsc --noEmit`, `npx expo lint`, `npm test`, `npx expo export --platform web --output-dir /tmp/gdb-web`(후 삭제), `npx expo-updates fingerprint:generate --platform ios`·`android` hash가 61485f07… / 6ad8ff7c…와 동일. 4줄 보고.

## [DESIGN] Tasks
- UIUX(gatjidolbom-uiux, 2순위, DEV 후 — 같은 CheckinCard·index.tsx): 위계 = 깃발(accent 탭) > '지금 하면 좋아요'(sage) > '시간 지났어요'(sand, 가장 조용). 지난 카드는 흐리게/취소선/순서 이동 금지(탓하는 느낌 방지). 깃발과 passed 칩이 한 카드에 동시에 오지 않음 확인. 접근성 라벨 = 칩 문구, 1.3x 글자·320pt에서 메모 링크와 칩 겹침/말줄임 확인. 배너·완료 버튼 위치 불변(광고 비침범).
- DESIGN(gatjidolbom-design, 3순위, UIUX 후): sand 배지(`colors.sand` 배경 + `colors.textSoft` 글자)가 라이트·다크 모두 4.5:1 이상인지 `theme.test.tsx`에 쌍 추가해 검증. 미달이면 팔레트 두 곳에 같은 키로 보정(하드코딩·빨강/산호 계열 금지, 차가운 회색 금지). 타임라인 passed 텍스트 색 `textSoft`도 동일 검증.
- 두 팀 완료 조건: tsc·expo lint·npm test·web export 통과, fingerprint 불변. 4줄 보고.

## [DOCS] Tasks
- 해당 없음(개인정보·스토어 문구 변경 없음). 1.1.0 공개 후 OTA 릴리스 메모에만 한 줄.

## [QA] Acceptance Criteria
1. 09:44, 아침 식사(07:30~08:15) 미완료 + 점심(12:00) 미완료: 아침에 '시간 지났어요'(sand)·깃발 없음, 점심에 '다음 순서' 깃발. 시각이 분 경계를 넘거나 앱 복귀 시 칩이 자동 갱신.
2. 뱃지 9 예시: 시작 지난 미완료 항목의 '지금 하면 좋아요'+'시간 지났어요' 칩 수 합 == 오늘 탭 뱃지 수(badge.ts 무변경). 모든 미완료가 지난 경우 깃발 없음, 완료 시 해당 카드 칩·깃발 즉시 재배치.
3. 회귀: 창 안 항목 '지금 하면 좋아요' 유지, 같은 시각 tie-break(단일 시각 우선) 유지, 라이트/다크 대비 테스트 통과, 금칙어(지연·놓침·late·missed) 스캔 0건, fingerprint 61485f07/6ad8ff7c 불변, 배너 위치 불변.
