# SPEC 3차 — 1.0.3: iPhone Duo 실물 대응(오른쪽 세로 상태 열·탭 레일·방향 정책 재설계) + v5 Duo 목업 재제작 (2026-12-10)

## Goal & Release Type
Duo처럼 상태바가 화면 오른쪽 세로 열에 있는 기기에서는 앱이 그 열을 피하고 탭 이동을 상태 열 아래 오른쪽 세로 레일로 옮기며, Duo 외부·내부 모두 가로/세로를 자유롭게 쓰게 한다.
그 실제 레일 화면을 실물 모양(오른쪽 상태 열, 아일랜드·홈 인디케이터 없음, 비대칭 라운드, 얇은 베젤) 목업으로 다시 만든다.
[배포 유형: Native-Build(1.0.3 미출시 계열)] 이번 증분은 JS 전용, 패키지·app.json·plugins 변경 금지 → fingerprint iOS **f9f81864 유지가 통과 조건**(바뀌면 중단 후 보고). push·OTA·EAS build/submit·ASC 업로드·원격 DB 금지, 로컬 커밋까지. 개인정보 수집 항목 변동 없음.
## 실물 확인 사실 (PM이 사진 2장 직접 확인)
- 외부(사진 2, 가로로 들고 사용): 오른쪽 가장자리 세로 열에 위→아래 펀치홀 카메라 → 위치 화살표 → 시간(12:19) → 점선 링 안 Wi-Fi, 그 바로 아래 앱의 뒤로가기(<)·툴바 버튼이 같은 열에 세로로 이어짐. 아일랜드·홈 인디케이터 없음. 라운드: 왼쪽 두 모서리 작고, 오른쪽 위 중간, 오른쪽 아래가 가장 크게 둥금.
- 내부(사진 3, 가로 951x669): 오른쪽 열에 시간(9:41)+링 Wi-Fi만, 앱 콘텐츠는 그 열 왼쪽까지. 네 모서리 라운드는 비슷(오른쪽 약간 큼), 프레임 위·아래 중앙에 힌지 홈 표시, 오른쪽 측면 버튼. 두 화면 모두 가로 사용이 기본 모습.
## 설계 결정 (PM)
- **레일 모드 감지(insets 기준, 방향값·기기명 금지):** `railModeFor(insets, platform) = platform==='ios'|'web' && insets.right >= RAIL_MIN_INSET(40) && insets.bottom < 8 && insets.right > insets.left + 16`. 일반 iPhone 가로(좌우 대칭·bottom 21)와 Android 3버튼 내비(right 48·bottom 0)는 제외(Android는 platform으로 제외). 실기기는 iOS 27.1 SDK 빌드에서만 insets가 이렇게 온다(26 SDK면 호환 모드 → 레일 미발동, 정상).
- **방향 정책 재설계:** `allowRotate = shortSide >= 600 || longSide/shortSide < ASPECT_LOCK_MIN(1.6)`. 잠금 대상 = 길쭉한 폰(440x956=2.17, SE 375x667=1.78, Android ≥2.0). 해제 = Duo 외부 678/466=1.46, 내부 951/669=1.42, 태블릿·폴더블. 회전해도 비율 불변이라 되먹임 없음.
- **분할:** 기존 `split = w>=900 && w>h` 유지(w는 창 폭). 레일+분할이면 콘텐츠 좌우 패딩을 대칭(`max(insets.left, insets.right)`)으로 줘서 1:1 거터가 화면 정중앙 = 힌지 위에 남게 한다.
| 창 | 비율 | 회전 | 레이아웃 | 탭 |
|---|---|---|---|---|
| Duo 외부 가로 678x466 | 1.46 | 허용 | 단일 열(최대 640, 레일 왼쪽 영역에 가운데) | 오른쪽 레일 |
| Duo 외부 세로 466x678 | 1.46 | 허용 | 단일 열 | insets대로(오른쪽 열이면 레일, 위 상태바면 하단 탭) |
| Duo 내부 가로 951x669 | 1.42 | 허용 | 1:1 분할(거터=힌지) | 오른쪽 레일 |
| Duo 내부 세로 669x951 | 1.42 | 허용 | 단일 640 | insets대로 |
| 일반 iPhone 440x956 / Android 폰 | ≥1.6 | 세로 잠금 | 단일 | 하단 탭(현행) |
- **레일 탭:** 폭 = `max(insets.right, 64)`, 위쪽 `RAIL_TOP_RESERVE=120`(상태 열 높이 추정, 상수로 조정) 아래부터 4개 항목 세로(아이콘 22+라벨 10, 항목 높이 56, 위 정렬), 배경 colors.bg(상태 열과 이어짐), 왼쪽 hairline border. 레일 아래쪽은 비움.
- **배너(레일 모드):** 메인 탭 콘텐츠 영역 최하단 1개 유지(스크롤 밖, 구분선+여백, 높이 0 규칙 불변), 레일 열에는 절대 넣지 않음, 배너 오른쪽 끝과 레일 사이 ≥16pt — 레일 항목은 위 정렬이라 배너와 탭 버튼이 인접하지 않음. 완료 버튼 비인접 불변.
## [DEV] Tasks — A: 앱 코드 (gatjidolbom-dev, sonnet, 먼저)
작업 전 `graphify query "TabsLayout Screen useSafeAreaInsets layoutModeFor orientationPolicy"`로 위치 확인 후 해당 파일만 연다. 수정 후 `graphify update .`.
A1. `src/theme/layout.ts`: `ASPECT_LOCK_MIN=1.6`, `RAIL_MIN_INSET=40`, `RAIL_TOP_RESERVE=120`, `RAIL_MIN_WIDTH=64`; `layoutModeFor(w,h)`의 allowRotate를 위 식으로 교체; 순수 함수 `railModeFor(insets, platform)` 추가. `src/hooks/useLayoutMode.ts`가 `{split, allowRotate, rail, railWidth}` 반환(useSafeAreaInsets+useWindowDimensions).
A2. 탭 레일: `node_modules/@react-navigation/bottom-tabs`의 types(d.ts)에서 `tabBarPosition`('right') 지원만 grep 확인(다른 탐색 금지). 지원+상단 예약 가능 → `(tabs)/_layout.tsx`에서 rail일 때 `tabBarPosition:'right'`, `tabBarStyle {width: railWidth, paddingTop: RAIL_TOP_RESERVE, borderLeftColor: colors.border, backgroundColor: colors.bg}`, `tabBarLabelPosition:'below-icon'`, 항목 높이 56. 미지원/제어 불가 → `tabBar` prop에 커스텀 `src/components/TabRail.tsx`(testID `tab-rail`, 각 항목 accessibilityRole tab·selected, 최소 터치 44). 비레일은 현행 하단 탭 그대로.
A3. `src/components/ui.tsx` `Screen`: rail이면 상단 inset 0 → 상단 패딩 16, 콘텐츠가 레일 영역과 이중 패딩되지 않게(네비게이터가 이미 레일 폭을 빼면 insets.right 재적용 금지) 확인. rail+split이면 좌우 대칭 패딩으로 거터=창 중앙. 배너 영역은 콘텐츠 영역 폭(레일 제외). 탭 밖 화면(welcome·login·onboarding·BottomSheet·ConfirmDialog)은 insets.right 영역 침범 금지(SafeArea edges에 right 포함, 시트는 레일 제외 영역 가운데).
A4. **웹 전용 insets 시뮬레이션(프로덕션 무영향):** `src/lib/simInsets.ts`(네이티브·기본 null) + `simInsets.web.ts`: `process.env.EXPO_PUBLIC_SIM_INSETS==='1'`일 때만 URL `?simInsets=duo-outer-land|duo-inner-land|t,r,b,l` 파싱(프리셋 `{top:0,right:62,bottom:0,left:0}`, 잘못된 값은 null). 루트 `_layout.tsx` SafeAreaProvider 바로 안에서 값이 있으면 `SafeAreaInsetsContext.Provider value={sim}`로 덮어 모든 `useSafeAreaInsets`가 따르게 함. EAS env·.env에 이 변수 추가 금지(캡처용 export에서만 명령줄로 설정).
A5. 방향 정책은 기존 `orientationPolicy`가 새 allowRotate를 그대로 따름(코드 변경 최소). CLAUDE.md UX 규칙 방향 줄을 "비율<1.6 또는 짧은 변≥600이면 회전 허용, 오른쪽 상태 열(insets) 기기는 레일 탭·배너는 콘텐츠 최하단(레일 금지)"으로 1줄 교체.
A6. 테스트: `layoutMode.test.ts`(440x956·375x667 잠금 / 466x678·678x466·669x951·951x669·1024x768 허용 / 951x669만 분할), `railMode.test.ts`(Duo 프리셋 → true, 일반 iPhone 가로 {l59,r59,b21}·android {r48,b0}·0 insets → false), `simInsets.test.ts`(플래그 off → null, 프리셋·숫자 파싱, 잘못된 값 null), 탭/Screen 렌더(951x669+Duo insets: tab-rail 존재·하단 탭 없음·split-left/right·배너 1개가 레일 밖 / 440x956: 하단 탭 현행).
완료 조건: `npx tsc --noEmit`·`npx expo lint`·`npm test`·`npx expo export --platform web --output-dir /tmp/gdb-export`(후 삭제) 통과, `npx expo-updates fingerprint:generate --platform ios`·`android` hash가 직전(iOS f9f81864)과 동일함을 보고. 로컬 커밋(한글).
## [DEV] Tasks — B: v5 Duo 도구 수정·렌더 (gatjidolbom-dev, A 커밋 후; design은 Bash 없어 dev가 담당)
대상 `/projects/store-art-drafts/gatjidolbom/v5/tools/{template.html,capture.mjs,compose.mjs,README.md}`만. iphone69 세트·`header/header.png`(사용자 확정본)·search 이미지는 **절대 수정·재생성 금지**(compose가 해당 출력은 건너뛰게).
B1. 캡처: `EXPO_PUBLIC_SIM_INSETS=1 npx expo export --platform web --output-dir /tmp/gdb-v5-sim` → serve(127.0.0.1:18431) → 뷰포트 = 화면 전체 pt(상태바 띠 빼지 않음) + `?simInsets=` : duo-outer 678x466(duo-outer-land), duo-inner 951x669(duo-inner-land), @3x. 앱이 오른쪽 62pt 열과 레일을 직접 그린다. 가족명 치환·'심사|데모' 0건 assert·초대 코드/이메일 블러 유지.
B2. 목업(template): 상태바 띠·Dynamic Island·홈 인디케이터·힌지선 **제거**. 오른쪽 상태 열 오버레이(레일 위쪽 120pt 안): 외부 = 펀치홀(지름 11pt, #0B0A09, 열 가운데, 위 14pt) → 시간 '9:41' 15pt Semibold → 점선 링(지름 26pt, 1.5pt dash) 안 Wi-Fi 글리프 / 내부 = 시간 → 링 Wi-Fi(위 16pt부터). 글자색 라이트 #1F1B17·다크 크림(앱 토큰값). 화면 라운드(pt): 외부 TL 26·BL 26·TR 44·BR 92, 내부 TL/BL 40·TR/BR 48. 베젤 = 화면 짧은 변 2%(얇게), 외곽 라운드 = 각 화면 라운드+베젤, 프레임 #1F1B17+1px 하이라이트. 내부만 프레임 위·아래 정중앙 힌지 홈(폭 18pt·깊이 2pt, 8% 밝기)과 오른쪽 측면 버튼 2개. 그림자 2겹 기존값.
B3. 출력·권고: Duo 외부는 **가로 세트 기본** `v5/duo-outer-landscape/01~05`(2034x1398), 내부 가로 `v5/duo-inner-landscape/01~05`(2853x2007) 재생성. 기존 세로 세트(duo-outer·duo-inner)는 `v5/_backup-portrait/`로 이동 보존(ASC가 가로 거부 시 예비). 가로 캔버스 규칙은 2차 수치(기기 높이 68%, 여백·카피) 유지.
B4. 생성 PNG를 Read로 직접 보며 자체 점검 통과까지 반복: 상태 열이 오른쪽·레일이 그 아래·콘텐츠가 열 침범 없음 / 아일랜드·홈 인디케이터 0 / 외부 오른쪽 아래 라운드가 가장 큼 / 내부 분할 거터가 화면 중앙 / 기기·카피 잘림·겹침 0 / 1장 축소 판독. `store/ios/v5-copy.md` 업로드 메모를 "Duo 외부·내부 모두 가로 기본, 세로는 예비"로 갱신.
## [DESIGN] Tasks
이번 차수 단독 호출 없음(도구 수정은 DEV-B). 체크 포인트는 DEV-B4·QA에 포함: 순위/우승/점수/경쟁 0건, 배너·레일 가림/합성 금지, 하드코딩 색 신규 0건(예외: 목업 template).
## [DOCS] Tasks
해당 없음(개인정보처리방침·약관 변경 없음). 1.0.3 releaseNotes 문구 추가는 사용자 결정 후.
## [QA] Acceptance Criteria (gatjidolbom-qa, haiku)
1. 검증 4종 통과(신규 railMode·simInsets·layoutMode 테스트 포함), fingerprint iOS f9f81864·Android 직전값 동일, package.json·app.json·plugins·eas.json 무변경, 금칙어·하드코딩 색 신규 0건, `EXPO_PUBLIC_SIM_INSETS`가 .env·eas.json에 없음.
2. 웹 회귀: 플래그 없는 export에서 `?simInsets=`가 무시됨(하단 탭 현행) / 플래그 export에서 678x466·951x669 duo 프리셋 → 오른쪽 레일·열 침범 없음·배너 1개 레일 밖·951x669 거터 중앙 / 440x956·669x951(sim 없음) 기존 레이아웃·카드 순서 동일, 바텀시트·웰컴 잘림 없음.
3. v5: duo-outer-landscape 2034x1398·duo-inner-landscape 2853x2007 각 5장, 아일랜드·홈 인디케이터 0, 오른쪽 상태 열 표시, iphone69·header.png·search 파일 해시 무변경, '심사'·'데모'·실명·초대 코드 노출 0건.

## 사용자 결정·불확실
상태 열 폭(62pt)·높이(120pt)는 사진 추정값 → Xcode 27.1 시뮬레이터 Duo 실측으로 보정 필요 / Duo 세로 방향의 상태바 위치 미확인(insets 판정이라 자동 대응) / ASC Duo 가로 규격 수용 여부 / 1.0.3 빌드·제출 승인.
