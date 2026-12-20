# SPEC: 오늘 탭 '완료' 햅틱 + 잠깐 뜨는 완료 팝업 (2026-12-20)
## Goal & Release Type
오늘 탭 CheckinCard '완료'가 저장에 성공하면 플랫폼별 성공 햅틱 1회와 1.3초짜리 작은 완료 팝업(체크 아이콘 + "완료했어요")을 띄운다.
미완료로 되돌리기·빠른 기록·실패 시에는 띄우지 않는다. 기존 문장형 토스트(3.5초)는 그대로 둔다. [배포 유형: JS-OTA] (expo-haptics ~58.0.8 설치됨, 패키지·app.json·plugins 변경 없음, fingerprint iOS b326f6b1 / Android 24346269 유지 필수 → 빌드 없음)

## [DEV] Tasks (먼저 실행. 작업 전 `graphify query "refreshHaptic CheckinCard checkIn Screen"`, 그래프가 가리킨 파일만 열 것)
1. `src/native/haptics.native.ts`에 `completeHaptic(): void` 추가 (refreshHaptic은 그대로). 설치본 API 확인 결과: `notificationAsync`, `performAndroidHapticsAsync(AndroidHaptics)`가 있고, `AndroidHaptics.Confirm`은 API 30(R) 이상만 지원(미만이면 네이티브가 HapticTypeNotSupportedException으로 reject). `Virtual_Key`는 모든 API에서 지원. VIBRATE 권한 불필요.
   - iOS: `Haptics.notificationAsync(NotificationFeedbackType.Success)`
   - Android: `performAndroidHapticsAsync(Number(Platform.Version) >= 30 ? AndroidHaptics.Confirm : AndroidHaptics.Virtual_Key)`
   - 그 외 플랫폼은 return. 모두 `try { void p.catch(() => undefined) } catch {}`로 조용히 무시. 기기 '터치 진동' 설정이 꺼져 있으면 Android는 울리지 않는데, 이건 정상 동작이다.
   - `src/native/haptics.ts`(웹 스텁)에 `export function completeHaptic(): void {}` 추가.
2. `src/store/useApp.ts`: `guard`가 성공하면 `true`, catch로 빠지면 `false`를 반환하게 바꾼다. 타입은 `checkIn: (...) => Promise<boolean>`(다른 액션은 void 유지 또는 boolean, 기존 호출부가 깨지지 않게). 대상이 없어 일찍 return하는 경우(`!item || !currentUserId`)에도 `false`.
3. `src/hooks/useDonePulse.ts`(신규): `{ pulseKey: number; visible: boolean; show(): void }`. `show()`는 pulseKey+1, visible=true, 기존 타이머를 지우고 `DONE_PULSE_MS = 1300` 뒤 visible=false. 언마운트할 때 타이머 정리. 연속 완료 시 타이머를 다시 시작한다.
4. `src/components/ui.tsx` `Screen`에 `overlay?: React.ReactNode` prop 추가. KeyboardAvoidingView 안, 스크롤/분할 영역 다음과 `BannerAdSlot` 앞에 `<View pointerEvents="box-none" style={StyleSheet.absoluteFill}>{overlay}</View>`로 렌더한다(스크롤되지 않고 레이아웃도 밀지 않음).
5. `src/components/DonePulse.tsx`(신규 최소 구현, 시각 다듬기는 DESIGN): props `{ visible: boolean; pulseKey: number; label: string }`, `testID="done-pulse"`, `pointerEvents="none"`. visible이 true로 바뀌거나 pulseKey가 바뀌면 `AccessibilityInfo.announceForAccessibility(label)`를 1회 호출. `accessibilityLiveRegion="polite"`(Android), `accessibilityRole` 없음(포커스 이동 금지).
6. `src/app/(tabs)/index.tsx`: `useDonePulse()`는 반드시 line 64의 early return보다 위에서 호출한다(훅 순서). CheckinCard `onCheck`는 `smooth(); void (async () => { if (await checkIn(it.id, note, withIds)) { completeHaptic(); pulse.show(); } })();`. `Screen`에 `overlay={<DonePulse visible={pulse.visible} pulseKey={pulse.pulseKey} label={t('today.donePulse')} />}`. undoCheckin·leaveCheckin·quickLog·setCheckinWith에는 연결하지 않는다.
7. i18n `today.donePulse` 4종: ko "완료했어요" / en "Done" / ja "完了しました" / es "Hecho". 누가 했는지·비교 문구는 넣지 않는다.
8. 테스트: `jest.setup.ts`의 expo-haptics mock에 `notificationAsync`, `NotificationFeedbackType{Success}`, `performAndroidHapticsAsync`, `AndroidHaptics{Confirm,Virtual_Key}` 추가. `src/__tests__/haptics.test.ts`에 다음을 추가한다: 네이티브 모듈 직접 import, Platform.OS/Version 모킹으로 iOS→Success, Android 30→Confirm, Android 29→Virtual_Key, reject여도 throw 없음, 웹 스텁 no-op. `useDonePulse` 타이머 테스트(fake timers: 1300ms 뒤 숨김, 연속 show 시 재시작). 오늘 탭 테스트: 성공 시 done-pulse 표시와 햅틱 1회, checkIn 실패(false) 시 둘 다 없음, 미완료 되돌리기 시 없음.
9. 검증: tsc·expo lint·npm test·web export·`fingerprint:generate --platform ios`(b326f6b1)와 android(24346269) 일치 확인, `graphify update .`.

## [DESIGN] Tasks (DEV 완료 후 순차 진행. 파일 `src/components/DonePulse.tsx`의 스타일과 애니메이션만 수정, props 계약은 바꾸지 않음)
- 위치는 화면 상단 가운데(safe-area top + 8). 하단 배너와 완료 버튼에서 떨어뜨려 광고 오터치를 막는다. 폭은 내용에 맞추고 최대 `CONTENT_MAX_WIDTH`, 분할 모드에서도 두 열 사이 거터(힌지)를 가리지 않게 오른쪽 열 기준이나 가운데 pill로 작게 둔다.
- 알약 모양: `sageSoft` 배경 + `sageLine` 테두리, `checkmark-circle` 18(primary) + 13~14pt 600 글자(`sageDark`). 색은 `useTheme()` 토큰만 쓰고 다크에서는 그림자 대신 테두리. 대비 4.5:1 이상.
- 애니메이션: 120ms 페이드인(+translateY 6→0), 1300ms까지 유지한 뒤 200ms 페이드아웃(`nativeDriver`). `useReduceMotion()`이 true면 이동 없이 즉시 보였다가 사라진다. pulseKey가 바뀌면 불투명도를 1로 리셋한다.
- 공정성 UX: 구성원 이름·색·횟수·비교를 표시하지 않고 중립 문구만 쓴다. 축하 과장(폭죽 등) 금지.

## [DOCS] Tasks
- 해당 없음. 수집 개인정보 변동 없음(햅틱·UI만, 저장 데이터 없음), 개인정보처리방침 갱신 불필요.

## [QA] Acceptance Criteria
1. 완료를 누르면 저장 성공 후 햅틱 1회와 done-pulse가 표시되고 약 1.3초 뒤 사라진다. 연속 2회 완료하면 햅틱 2회, 팝업은 마지막 완료 기준으로 다시 1.3초. 실패, 미완료 되돌리기(ConfirmDialog), 빠른 기록에서는 햅틱과 팝업이 모두 없다(빠른 기록은 기존 quickToast만).
2. 회귀: 기존 toast(초대·빠른 기록 3.5초), 당겨서 새로고침 햅틱, 하단 배너 위치와 높이, 분할·레일 레이아웃이 그대로다. 팝업은 pointerEvents none이라 아래 버튼 탭을 막지 않는다. 웹에서 예외가 없다.
3. tsc·lint·npm test(신규 포함)·web export 통과, fingerprint iOS b326f6b1 / Android 24346269 불변(JS-OTA, 1.0.6만, 신기능이라 백포트 없음). 금지 문구 스캔(순위·우승·경쟁, 이름 강조) 0건, 하드코딩 색 0건.
