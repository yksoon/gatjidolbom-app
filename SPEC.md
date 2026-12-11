# SPEC 4차 — 함께 완료(공동 체크인): 한 기록에 여러 수행자 (2026-12-11)

## Goal & Release Type
아빠·엄마가 같이 한 돌봄을 한 번의 '완료'로 "함께" 기록하고, 두 사람 모두의 기여로 동등하게 인정한다.
기존 혼자 기록·구버전 앱은 그대로 동작(추가 컬럼, 기본값 빈 배열). 신기능이라 N(1.0.3 런타임 f9f81864) 전용, N-1 백포트 없음.
[배포 유형: Edge/SQL-승인필요 → 이후 JS-OTA] — 0011 원격 적용(사용자 승인 대기)이 OTA보다 먼저. checkin-notify 재배포도 승인 대기(미배포 시 기존 문구로 동작).

## [DEV] Tasks (gatjidolbom-dev, 먼저 실행)
- 결정(데이터 모델): 참여자 테이블 대신 `checkin_logs.with_user_ids uuid[] not null default '{}'`(actor 제외 공동 수행자). 근거: 구성원 최대 4명·조인/Realtime 이벤트 1건 유지·구버전 insert 무영향.
- `supabase/migrations/0011_checkin_with_members.sql`(신규): ① 컬럼 추가 ② check `not (actor_user_id = any(with_user_ids))`, `cardinality(with_user_ids) <= 3` ③ BEFORE INSERT/UPDATE 트리거 `validate_checkin_with()`(security definer): 배열 중복 제거·모든 id가 같은 space_members인지 검사, 아니면 raise ④ UPDATE 제한 트리거: with_user_ids 변경은 actor(추가·삭제) 또는 "본인만 빠지기"(old - new = {auth.uid()})만 허용 ⑤ GIN 인덱스 `(with_user_ids)` ⑥ `delete_my_account()` 재정의(0003 본문 그대로 + 공간 남을 때 `update checkin_logs set with_user_ids = array_remove(with_user_ids, v_uid) where space_id=... and v_uid = any(with_user_ids)`). RLS 정책 `checkin_logs_all`(구성원 전체)은 변경 없음.
- `src/domain/types.ts`: `CheckinLog.with_user_ids: string[]` + 헬퍼 `participantsOf(log) = [actor, ...with]`(src/domain/checkin.ts).
- `src/data/repository.ts`·`supabaseRepository.ts`·`localMock.ts`·`seed.ts`: `NewCheckin.with_user_ids?: string[]`(기본 []), 신규 `updateCheckinWith(logId, ids)`; 응답 정규화 `with_user_ids ?? []`(Realtime·구데이터 null 방어, `src/data/realtime.ts`도).
- `src/store/useApp.ts`: `checkIn(itemId, note, withIds?)`, `quickLog(key, withIds?)`, `setCheckinWith(logId, ids)`(actor만), `leaveCheckin(logId)`(본인을 배열에서 제거). `toggleReaction`: 현재 사용자가 participants에 포함되면 무시. undo는 기존대로 actor만.
- 결정(통계): `src/domain/contribution.ts` — 함께 기록은 참여자 각자에게 가중치 전액(w)·건수 +1 인정(0.5 분배 아님). bucket의 구간 total(전체 대비 시간대·카테고리 비율)은 로그당 w 1회만 더함. `ContributionResult.togetherCount`·`MemberShare.togetherCount` 추가. 근거: "반쪽짜리 참여" 인식이 갈등 유발, 같이 깨어 있던 야간은 둘 다 온전히 힘듦 → 비율은 자연히 50:50 방향으로 완화될 뿐 누구도 손해 없음.
- `src/domain/report.ts`·`badge.ts`·`src/native/widgetBridge.ts`: 참여자 기준 집계, 위젯 문구 "엄마·아빠 함께".
- `supabase/functions/_shared/notifyLogic.ts`·`checkin-notify/index.ts`: 수신자 = 구성원 − actor; with에 포함된 사람에게는 "엄마가 '목욕'을 함께 완료로 기록했어요", 그 외 "엄마·아빠가 함께 '목욕'을 완료했어요". select에 with_user_ids 추가. (배포는 승인 대기)
- 예외: 0011 미적용 서버에 with_user_ids insert 시 PGRST204(column 없음) → with 없이 재시도하지 말고 오류 표시(조용한 기여 누락 방지). 탈퇴·추방된 id는 members에 없으면 표시에서 제외.
- 테스트: contribution(함께 전액·total 1회·togetherCount), notifyLogic 문구/수신자, useApp(leave·reaction 차단), verify-sql(0011 제약·트리거·delete_my_account array_remove).

## [DESIGN] Tasks (gatjidolbom-design, DEV 후 순차)
- `src/components/CheckinCard.tsx`: 완료 원 왼쪽에 작은 토글 칩 "함께"(기본 꺼짐, 매번 초기화 — 습관적 부풀리기 방지). 구성원 2명이면 상대 1명 자동 선택, 3명 이상이면 `src/components/WithMemberSheet.tsx`(신규, 체크박스) 열기. 칩 켜짐 상태는 구성원 색 점 겹침으로 표시.
- `src/components/QuickLogSheet.tsx`: 상단에 "나 혼자 / 함께" 2분할 선택(기본 나 혼자).
- `src/components/DoneCard.tsx`: 함께 기록은 배경을 두 구성원 톤으로(좌측 막대 위·아래 2색 분할, 카드 배경은 sageSoft), 이름 점 2개 + "엄마·아빠 함께 · 07:39 완료". actor: "함께한 사람 수정" 링크. with에 포함된 상대: "나는 빠질게요"(ConfirmDialog, 비난 없는 문구 "기록에서 내 이름만 빠져요"). 참여자에게 리액션 칩 숨김.
- 결정(확인/거절 없음): 상대 승인 없이 즉시 반영, 대신 상대에게 알림 + 언제든 "빠지기" 가능. 근거: 육아 중 승인 대기는 기록 누락·미결 상태를 만들고, 승인/거절 버튼은 '심사' 구도로 갈등 유발.
- `src/app/(tabs)/contribution.tsx`·캘린더 기록 목록: 구성원별 "함께 N건 포함" 보조 문구. 순위·승패 표현 금지, '함께' 비율을 칭찬형 문구로("이번 주 함께한 돌봄 6건").
- 광고 비침범: "함께" 칩·시트는 스크롤 콘텐츠 내부, 배너와 인접 금지(56 여백 유지), 바텀시트에 배너 없음. 색은 `useTheme()` 토큰만(memberTone), 다크 대비 4.5:1, 칩 터치 44pt.

## [DOCS] Tasks (gatjidolbom-docs, DEV와 병렬 가능)
- **개인정보처리방침 갱신 필요**: 수집 항목 '돌봄 기록'에 "함께 수행한 구성원(같은 돌봄 공간 구성원 식별자)" 추가, 탈퇴 시 "본인이 남긴 기록 삭제 + 다른 구성원 기록의 공동 수행자 목록에서 본인 제거" 명시. 초안 작성 후 web-docs-ops로 실배포 위임. ASC 개인정보 라벨·Play 데이터 보안 범주 변동 없음(기존 '기타 사용자 콘텐츠' 범위) — 확인만.
- 스토어 whatsNew 초안: "엄마·아빠가 같이 한 돌봄은 '함께'로 한 번에 기록해요. 두 사람 모두의 돌봄으로 담겨요."

## [QA] Acceptance Criteria
1. 함께 완료: A가 '함께'로 완료 → B 화면(Realtime)에 "A·B 함께" 카드, 기여도에서 A·B 각각 count+1·가중치 전액, 시간대/카테고리 total은 1회만, B "빠지기" 후 A만의 기록으로 복귀. 참여자는 리액션 불가.
2. 회귀: 혼자 완료·미완료(actor만)·오늘만·퀵로그·기존 with 없는 로그 표시/집계 값 불변, 배너 위치·다크 대비 테스트 통과. verify:sql로 0011 제약(본인 포함·비구성원·4명 초과 거부)과 delete_my_account 후 배열 정리 확인.
3. 검증 스위트: `npx tsc --noEmit`, `npx expo lint`, `npm test`(테스트 수 보고), `npx expo export --platform web`, `npm run verify:sql`, fingerprint iOS = f9f81864(네이티브 변경 없음 확인). 원격 0011 적용·checkin-notify 배포·OTA는 사용자 승인 대기로만 보고.
