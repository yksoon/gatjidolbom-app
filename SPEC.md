# SPEC: 날짜 변경·포그라운드 복귀·주기 자동 새로고침 + 당겨서 새로고침

## Goal & Release Type
앱을 밤새 열어 둔 뒤에도 오늘·캘린더·돌봄 흐름 탭이 자동으로 오늘(KST) 기준으로 바뀌고 서버 데이터를 다시 불러오게 한다. 주요 탭은 아래로 당겨 수동으로 새로고침할 수 있다.
[배포 유형: JS-OTA] RN 내장 `AppState`·`RefreshControl`, 웹 `document`/`window` 이벤트만 쓴다. 새 패키지·플러그인·app.json·package.json 변경 금지 → fingerprint 9c0a8849 유지. DB·Edge·개인정보 변동 없음.

## 원인 분석 (조사 결과)
1. 날짜 기준값이 고정됨: `(tabs)/contribution.tsx:30` `useMemo(() => new Date(), [])`는 마운트 시각으로 고정된다. `(tabs)/calendar.tsx:17-18` `todayKey`는 렌더할 때만 계산하고, `selected`는 어제 키로 남는다. `(tabs)/index.tsx:34` `dateKey(new Date())`도 리렌더가 없으면 갱신되지 않는다. 자정에 리렌더를 일으키는 트리거가 없다.
2. 복귀해도 재조회하지 않음: `src/lib/realtimeLifecycle.ts:41-56`에서 15초 유예 타이머가 백그라운드 동안 멈춘 경우(iOS JS 일시정지), `onForeground`가 `suspended=false` 상태로 `clear()`만 하고 return해 refresh를 건너뛴다. 또 lifecycle은 Supabase 모드에서만 붙고, 포그라운드 상태로 유지되면(화면 켜 둠, 웹 탭 계속 열림) 아무것도 재조회하지 않는다.

## [DEV] Tasks
- 작업 전 `graphify query "realtimeLifecycle resync dateKey Screen"` / `graphify explain "createRealtimeLifecycle"` / `graphify path "useRealtimeSync" "resync"`로 관련 코드를 먼저 찾고, 그래프가 가리킨 파일만 연다. 수정 후 `graphify update .`를 실행한다.
- **신규 `src/lib/autoRefresh.ts` (순수 로직, 의존성 주입):** `createAutoRefresh({ refresh, now=()=>new Date(), intervalMs=5*60_000, minGapMs=30_000, onDayChange })` → `{ onForeground(), onBackground(), tick(), dispose() }`.
  - 상태: `lastKey=dateKey(now())`, `lastAt`, `inflight: Promise|null`, `fg=true`, `interval`, `midnightTimer`.
  - `run(reason)`: `inflight`가 있으면 그 Promise를 재사용한다(중복 요청 방지). `reason!=='day'`이고 `now-lastAt<minGapMs`이면 건너뛴다. 실행 후 `lastAt` 갱신, finally에서 `inflight=null`. refresh 예외는 삼킨다(useApp guard가 error 표시).
  - `checkDay()`: `dateKey(now())!==lastKey`이면 `lastKey` 갱신 → `onDayChange(newKey)` → `run('day')`.
  - `onForeground`: 주기 타이머를 다시 켜고 자정 타이머를 다시 예약한 뒤 `checkDay()`, 날짜가 같으면 `run('fg')`. `onBackground`: interval·자정 타이머를 끄고 `fg=false`. 주기 tick은 `fg`일 때만 `checkDay()||run('interval')`.
  - 자정 타이머: 다음 KST 00:00까지 남은 ms(`makeKst`+`addDaysKey` 사용) + 1초 뒤 `checkDay()` 후 재예약. setTimeout이 늦게 불려도 매 tick·복귀 때 `checkDay`가 보정한다.
  - `attachAutoRefresh(deps)`: AppState `'active'`↔그 외, 웹은 `visibilitychange`·`focus`·`online`에 연결하고, 해제 함수에서 dispose를 포함해 모두 정리한다(realtimeLifecycle 연결 패턴을 따른다).
- **신규 `src/store/useToday.ts` (zustand):** `{ todayKey: string; setTodayKey(k) }`. 각 화면의 "오늘" 기준은 여기서 구독한다(`onDayChange`가 갱신).
- **`src/store/useApp.ts`:** `resync`를 single-flight로 바꾼다(모듈 변수 `resyncing` Promise 재사용). 신규 `pullRefresh(): Promise<void>`는 resync와 같은 Promise를 쓰고, 화면 스피너용 상태 `refreshing:boolean`을 둔다. 자동 새로고침은 silent(refreshing 미변경), 당김만 refreshing=true. `reset()` 시 false로 되돌린다.
- **`src/app/_layout.tsx`:** 신규 `useAutoRefresh()` — 조건은 `status==='authed'&&hasSpace&&ready`이며 LocalMock도 포함한다(요청 없음). 이 조건일 때만 `attachAutoRefresh({ refresh: () => useApp.getState().resync(), onDayChange: (k) => useToday.getState().setTodayKey(k) })`. live가 꺼지면 해제한다.
- **`src/lib/realtimeLifecycle.ts`:** 채널 재구독만 담당하도록 유지한다. `onForeground`의 `deps.refresh()`는 autoRefresh와 중복되지만 single-flight와 minGap으로 1회로 합쳐지므로 그대로 둔다. 단, 유예 타이머가 멈춘 경우 복귀 시 refresh가 누락되던 문제는 autoRefresh가 해결한다(lifecycle 수정 불필요, 회귀 테스트만).
- **화면:** `(tabs)/index.tsx:34`·`calendar.tsx:17`·`contribution.tsx:30`의 today/now를 `useToday((s)=>s.todayKey)` 기반으로 바꾼다(contribution `now`는 `useMemo(()=>new Date(), [todayKey])`). calendar는 `useEffect`로 todayKey가 바뀔 때 `selected===이전 todayKey`이면 새 todayKey로 옮긴다(사용자가 다른 날을 골랐으면 유지).
- **`src/components/ui.tsx` `Screen`:** 선택 prop `onRefresh?: () => Promise<void>`, `refreshing?: boolean`을 추가한다. scroll일 때 `refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} progressBackgroundColor={colors.card}/> : undefined}`. 웹(react-native-web)은 무동작이라 안전하다. 웹 수동 새로고침은 범위 밖이다.
- **테스트:** `src/__tests__/autoRefresh.test.ts`(jest fake timers): ①자정 넘김 시 onDayChange 1회+refresh 1회 ②복귀 시 refresh 1회, 30초 안의 재복귀는 생략 ③백그라운드 중 interval 미실행 ④inflight 중복 호출 시 refresh 1회 ⑤dispose 후 무동작. `useApp` resync single-flight 테스트, Screen onRefresh 렌더 테스트를 추가한다.
- 완료 조건: `npx tsc --noEmit`·`npx expo lint`·`npm test`·`npx expo export --platform web --output-dir /tmp/gdb-web`(확인 후 삭제)·`npx expo-updates fingerprint:generate --platform ios` hash 9c0a8849… 동일 확인까지 전부 통과해야 한다.

## [DESIGN] Tasks (DEV 완료 후 순차 — ui.tsx·탭 파일이 겹침)
- `(tabs)/index.tsx`·`calendar.tsx`·`contribution.tsx`에 `<Screen banner onRefresh={pullRefresh} refreshing={refreshing}>`를 연결한다. settings·login·welcome·onboarding·바텀시트에는 넣지 않는다.
- 스피너 색은 `useTheme()` 토큰만 쓴다(하드코딩 금지, 다크 대비 확인). 당김 영역은 ScrollView 안이고 배너는 스크롤 밖 고정을 유지한다(배너 위치·높이 불변, 체크인 버튼과 인접 금지 규칙 유지).
- 새로고침 실패 시 기존 `error` Soft 문구만 쓰고, 토스트·경쟁 표현은 추가하지 않는다. 자동 새로고침 중에는 화면을 깜빡이지 않는다(스켈레톤·로딩 문구 금지, silent).
- 완료 조건: DEV와 같은 검증 4종 통과, 탭별 onRefresh 연결 렌더 테스트를 추가한다.

## [QA] Acceptance Criteria
1. 날짜 변경: fake timer로 23:59:30(KST)→00:00:01을 지나면 todayKey가 바뀌고 오늘 탭 진행률·완료 목록·캘린더 선택일·돌봄 흐름 기간이 새 날짜 기준으로 바뀐다. resync는 1회만 호출된다.
2. 복귀·주기·중복: 백그라운드→active(웹 visibilitychange/focus)에서 resync 1회, 30초 안의 연속 복귀는 추가 호출 없음, 포그라운드 5분마다 1회, 백그라운드에서는 0회, 동시 트리거(복귀+realtime 재구독+당김)는 요청 1회로 합쳐진다.
3. 회귀: 당겨서 새로고침이 iOS/Android에서 스피너 표시 후 종료되고, 웹 export·렌더가 깨지지 않으며, 배너 위치·Realtime 15초 해제/재구독·로그아웃 시 타이머 정리(dispose)가 기존과 같다. fingerprint 불변이며 금지 패턴 스캔(하드코딩 색·순위 표현)을 통과한다.
