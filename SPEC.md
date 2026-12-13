# SPEC: 배너 광고 간헐 미노출(빈 슬롯/접힘) 안정화 (2026-12-13)

## Goal & Release Type
메인 탭 하단 배너가 "로드됐는데 빈 흰 칸(약 62pt)" 또는 "실패 후 다시 안 뜸"으로 남는 문제를 JS만으로 없앤다.
[배포 유형: JS-OTA] 패키지·플러그인·app.json 변경 없음 → fingerprint 불변(iOS f9f81864 / Android a5df39f5). 버그 수정이라 1.0.1(ota/1.0.1, 9c0a8849/0bc00c4f) 백포트 대상.

## 원인 분석 (근거 파일:라인)
- [확정] ② 실패 후 재시도 없음: `src/components/BannerAdSlot.native.tsx:57-60` 실패 시 `loaded=false`로 접기만 하고 재요청 경로가 없다. 재시도는 AdMob 콘솔 자동 새로고침 설정에만 의존 → 첫 요청 no-fill(code 3)이면 그 탭은 세션 내내 광고 없음.
- [확정] ⑤ 초기화 대기 없음: `:9-18` `initialize()`를 기다리지 않고 같은 렌더에서 `<BannerAd>`가 마운트(`:48`)되어 첫 요청이 초기화 전에 나간다. 첫 실패 확률↑.
- [확정] ③ 불필요한 리렌더: `BannerAdSlot`이 memo가 아니고 `Screen`(`src/components/ui.tsx:56`) 자식이라 당겨서 새로고침·5분 자동 새로고침의 `refreshing` 토글, 인셋·테마 변화, 자기 `loaded`/`keyboard` state 변화마다 `<BannerAd>`가 인라인 콜백(`:52,57`)과 함께 다시 렌더된다.
- [추정] 빈 흰 칸 = `loaded=true`인데 네이티브 GADBannerView 내용이 비는 상태(슬롯 높이 8+50+4=62pt, 배경 `colors.card` `:67`과 스크린샷 일치). 실패 이벤트 없이 생기는 경우라 ①리렌더 시 네이티브 재요청/교체 중 공백, ②react-navigation 비활성 탭 detach·백그라운드 복귀 후 iOS 배너 미복원 중 하나로 본다. 상태 boolean 하나로는 감지 불가.
- [해당 없음] ① ID: `src/config/ads.ts:12-15` iOS/Android 분리 실제 unit ID, `__DEV__`만 테스트 ID(`:19,30`), app.json:69-72 실제 App ID 정상. ④ 고정 `BannerAdSize.BANNER`(320x50), 분할(폭 900+)은 배너를 두 열 아래 1곳에 두므로 iPhone 세로와 무관. ⑥ 킬스위치 없음, 차단 조건은 `plan.showAds`(`src/utils/plan.ts:23`)뿐.
- [코드 외, 추정] ⑦ 비맞춤형 전용(`ads.ts:17`)+ATT 미사용(IDFA 없음)+신규 앱이라 국내 fill률이 낮고 no-fill이 자주 난다. AdMob 콘솔에서 앱-스토어 연결, app-ads.txt 인증 상태, 광고 단위 자동 새로고침(권장 60초)을 사용자가 확인해야 한다.

## [DEV] Tasks (gatjidolbom-dev) — 작업 전 graphify query "BannerAdSlot", 수정 후 graphify update .
1. `src/lib/adsInit.ts`(신규, 네이티브 전용 로직): `ensureAdsReady(): Promise<void>` 모듈 단일 promise(setRequestConfiguration G → initialize). 실패·5초 타임아웃이어도 resolve(광고 요청은 진행). `BannerAdSlot.native.tsx`의 `initAdsOnce` 대체.
2. `src/utils/adRetry.ts`(신규, 순수): `nextAdRetryDelayMs(attempt)` = min(30s·2^attempt, 300s), `MAX_AD_RETRIES = 5`(슬롯별 세션당). 성공 시 attempt 0으로 리셋.
3. `BannerAdSlot.native.tsx` 재구성:
   - 컨테이너: `ready`(ensureAdsReady 후 true) 전엔 BannerAd 미마운트·높이 0. `reqKey` state를 `<StableBanner key={reqKey}>`에 전달.
   - `StableBanner = React.memo(...)`: unitId는 모듈 상수로 1회 계산, requestOptions는 `AD_REQUEST_OPTIONS` 상수, 콜백은 `useRef`로 고정해 부모 리렌더가 BannerAd를 다시 렌더하지 않게.
   - 실패: 접기(높이 0 유지) → 탭 포커스(`useFocusEffect`, expo-router)이고 AppState active일 때만 백오프 타이머로 `reqKey+1`. 비포커스·백그라운드면 타이머 정지, 복귀 시 재개. 최대 횟수 초과 시 접힌 채 유지.
   - 빈 칸 방어: 로드 후 앱이 백그라운드에 30분 이상 있었다가 복귀하면 그 탭 포커스 때 `loaded=false`+`reqKey+1` 1회(탭 전환만으로는 재요청 금지 → 요청 폭증·빈도 제한 방지).
   - `BannerAdSlot` export도 `React.memo`. 언마운트 시 타이머·AppState 리스너 정리.
   - 로그: `[ads] retry attempt=N delay=Ms`, `[ads] reload after-bg` (기존 diagnostics 형식, 개인정보 없음).
4. 금지: 탭 전환마다 리마운트, 웹(`BannerAdSlot.tsx`) 변경, app.json/package.json 수정, 체크인 버튼 근접 배치 변경.
5. 검증 4종 + `fingerprint:generate` iOS/Android 해시가 f9f81864/a5df39f5와 같은지 확인. 백포트는 CLAUDE.md N-1 절차(9c0a8849/0bc00c4f 일치 필수).

## [DESIGN] Tasks
- 해당 없음(시각 변경 없음). 슬롯 스타일(`:66-69`)과 '로드 전/실패 = 높이 0' 규칙 유지.

## [QA] Acceptance Criteria
1. 단위 테스트 추가(`src/__tests__/bannerAdSlot.test.tsx`, jest.setup.ts 모킹 활용): 실패 시 높이 0 + fake timers 30s 후 BannerAd 재마운트(key 변경), 5회 초과 시 더 재시도 없음, 성공 시 attempt 리셋, 비포커스/백그라운드에서는 타이머 미동작, `ready` 전 BannerAd 미렌더. `adRetry.test.ts`에서 지연값 30/60/120/240/300s.
2. 리렌더 회귀: 부모 `Screen` 리렌더(refreshing 토글)·keyboard 토글 시 StableBanner 렌더 횟수 증가 없음(렌더 카운트 테스트). 탭 전환만으로 recordRequest 증가 없음.
3. 회귀: tsc·expo lint·npm test·web export 통과, 웹에서 배너 숨김 유지, paid(`showAds=false`)면 null, fingerprint iOS f9f81864/Android a5df39f5 불변. 실기기 확인 포인트: 캘린더 탭에 빈 흰 칸 미발생, `[ads]` 로그의 failed code 분포 수집(code 3 비율 높으면 ⑦ 계정 측 조치).

## 개인정보
- 수집·처리 항목 변경 없음(메모리 전용 상태·로그만). 개인정보처리방침 갱신 불필요. [DOCS] 해당 없음.
