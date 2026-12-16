# 2026-12-16 맞춤형 광고 허용 — 개인정보처리방침·약관·스토어 문서 변경 초안

- 상태: **초안 (게시 전)**. 공개 반영은 `web-docs-ops`가 맡는다. 게시가 끝나기 전에는 OTA를 실행하지 않는다 (SPEC 순서: DEV → QA → 정책 게시 → production OTA → push).
- 개인정보처리방침 갱신 필요: **예**
- 원문 기준: `docs/policy-drafts/2026-12-legal/privacy.{ko,en,ja,es}.md`, `terms.{ko,en,ja,es}.md` (게시본 `/projects/yksoon.github.io/gatjidolbom/privacy*.html`, `terms*.html`)
- 시행일: **2026-12-16 개정** (실제 게시일이 다르면 게시일로 기재)
- 코드 전제: `src/config/ads.ts`의 `AD_REQUEST_OPTIONS = {}` (DEV 1). 맞춤형 광고 요청 허용, 동의 결과는 Google UMP를 따른다. ATT 미사용, IDFA 미접근, 네이티브 변경 없음.

---

## 1. 정책 변경 핵심

1. 광고 요청을 "비맞춤형 전용"에서 "맞춤형 허용(UMP 동의 결과 따름)"으로 바꾼다.
2. Google AdMob이 광고 식별자(Android 광고 ID), 기기 정보(기종·OS·언어·IP 기반 대략적 위치), 광고 상호작용을 **맞춤형 광고 제공 목적**으로 처리할 수 있다고 명시한다.
3. iOS는 ATT를 요청하지 않으므로 IDFA에 접근하지 않는다. 다만 ATT 권한이 없으면 Google이 IDFA를 쓸 수 없어 **맞춤형 광고 제공이 제한될 수 있다**는 점을 함께 적는다 (4개 언어 문단 참고).
4. 아기 정보·돌봄 일정·체크인 기록·공동 수행자 정보는 광고 SDK로 **전송하지 않는다**는 문장을 유지·강조한다.
5. 거부 방법(Android·iOS·Google 광고 설정·앱 내 UMP 옵션)을 제6조에 추가한다.
6. 약관의 "비맞춤형" 표기를 삭제한다.

**사실 확인 필요 (게시 전 필수):** 아래 두 가지는 공개 문구를 확정하기 전에 AdMob 공식 문서·콘솔로 확인한다.
- (a) iOS에서 ATT 미허용 시 Google 맞춤형 광고 제공 범위 — 방침 문구는 "제한될 수 있음"으로 쓴다. 단정 문구로 바꾸려면 확인 후 수정.
- (b) EEA·영국·스위스 배포 상태 — 방침 제11조는 "현재 배포하지 않음"이고, 제4조는 UMP 동의 화면을 설명한다. 스토어 국가 설정(Play 제외 O7, ASC 국가)과 실제 노출 지역이 일치하는지 확인 후 제4조의 "동의 화면 대상 지역" 문장 적용 범위를 정한다 (OPEN-QUESTIONS O7 / L4).

---

## 2. 변경 전후 표

### 2-1. 개인정보처리방침 (`privacy.{ko,en,ja,es}.md`)

| 위치 (ko 기준) | 변경 전 (2026-12-16 UMP 개정본) | 변경 후 (이 초안) |
| --- | --- | --- |
| 요약 (:7) | 광고는 Google AdMob의 비맞춤형 배너(모든 탭 하단)만 사용 | 광고는 Google AdMob 배너(모든 탭 하단)를 사용하며, 광고 식별자·기기 정보 등을 맞춤형 광고 제공 목적으로 Google이 처리할 수 있음. ATT 권한은 요청하지 않음 |
| 제4조 항목 (:81) | 광고 식별자 등 (변경 없음) | 변경 없음. 목적 항목(:84)에 "맞춤형 광고 제공" 추가 |
| 제4조 적용 문단 (:87) | 앱은 맞춤형이 아닌(비개인화) 광고만 요청하며… | 4번 "개인정보 처리 설명" 블록 교체 (아래 3-1) |
| 제4조 UMP 목록 (:93) | 앱은 동의 여부와 관계없이 현재 비맞춤형 광고만 요청합니다 | 맞춤형 광고 허용, 동의 결과 따름으로 교체 (아래 3-2) |
| 제6조 광고 문장 (:120) | 광고는 맞춤형이 아닌 비맞춤형 광고만 요청합니다 | 맞춤형 광고 허용 + 거부 방법 링크 (아래 3-3, 4) |
| 제7조 권한 (:125) | 인터넷: 클라우드 동기화와 광고 표시에 사용 | 변경 없음 |
| 제10조 개정 이력 (신규) | — | "2026년 12월 16일 — 광고 맞춤 설정(맞춤형 광고 허용, UMP 동의 따름) 변경, 거부 방법 추가" |
| 제11조 11.2 표 (:169) | 광고 표시(비맞춤형) 및 기기 저장·접근 | 광고 표시(맞춤형 포함) 및 기기 저장·접근 — 법적 근거: 동의 (ePrivacy 제5조 제3항, IAB TCF 동의) (GDPR 제6조 제1항 (a)) — 법적 근거 문구는 L4 검토 |
| 제11조 11.3 (:173) | 기기 저장·접근 및 맞춤형이 아닌 광고 표시는 … | 기기 저장·접근 및 광고 표시(맞춤형 포함)는 광고 동의 화면에서 이용자가 선택한 내용을 따릅니다. 동의 전에는 광고를 요청하지 않습니다 |
| 제11조 11.4 | 변경 없음 | 변경 없음 (맞춤형 광고 거부 = 동의 철회로 안내) |

### 2-2. 이용약관 (`terms.{ko,en,ja,es}.md`)

| 언어 | 위치 | 변경 전 | 변경 후 |
| --- | --- | --- | --- |
| ko | 제7조 (:48) | 배너 광고(비맞춤형)를 게재하며 | 배너 광고를 게재하며 (괄호 삭제) |
| en | Article 7 (:50) | Google AdMob banner advertising (non-personalised) is shown | Google AdMob banner advertising is shown |
| ja | 第7条 (:50) | Google AdMob のバナー広告（非パーソナライズ） | Google AdMob のバナー広告 |
| es | Artículo 7 (:50) | anuncios banner de Google AdMob (no personalizados) | anuncios banner de Google AdMob |

> 주의: `docs/policy-drafts/terms.{en,es,ja}.md` (구 초안, 루트)에도 같은 문장이 있다. 게시는 `2026-12-legal/` 전체본 기준으로 하고, 구 초안은 같은 문구로 맞추거나 삭제 대상으로 정리한다.

### 2-3. 스토어 문서 (이 저장소에서 반영 완료)

| 파일 | 위치 | 변경 |
| --- | --- | --- |
| `store/ios/app-privacy.md` | :31, :34, :41, :57 | 기기 ID·광고 데이터·광고 SDK 설명을 맞춤형 허용 기준으로 수정. 추적 "아니오" 유지 근거와 ATT 재검토 조건 추가 |
| `store/ios/review-notes.md` | :26 | 광고 설명을 맞춤형 허용(UMP 동의 따름), ATT 없음, IDFA 미접근으로 수정 |
| `store/android/data-safety.md` | :22, :60 | 광고 목적을 "광고 (맞춤형 광고 허용, 광고 동의 상태 따름)"으로 수정. 코드 대조는 DEV 반영 후 재확인 |
| `store/android/app-content.md` | :15, :16, :23 | AD_ID 선언 설명·광고 맞춤 설정·아동 광고 설정 문구 수정 |
| `store/android/listing.{ko,en,es}.md` | :48 / :48 / :49 | "비맞춤형만 요청" 문장을 기기 설정·광고 동의 상태를 따른다는 문장으로 교체 (es는 SPEC 목록 밖이지만 같은 주장이라 함께 수정) |
| `store/android/closed-testing-checklist.md` | :56 | "광고 정책 준수(비맞춤형)" → "(맞춤형 허용, 광고 동의 상태 따름)" |

---

## 3. 4개 언어 교체 문단

### 3-1. 제4조 광고 처리 문단 (ko :87 / en :89 / ja :93 / es :89 계열)

- **ko:**
  앱은 **맞춤형 광고를 허용하는 설정**으로 광고를 요청합니다. Google은 광고 식별자(Android 광고 ID), 기기 정보(기종·운영체제·언어·IP 주소 기반 대략적 위치), 광고 노출·클릭 기록을 **맞춤형 광고 제공 목적**으로 처리할 수 있습니다. 광고 요청 전 동의 화면 대상 지역에서는 Google UMP 동의 결과를 따릅니다. 앱은 iOS의 '앱 추적 투명성(ATT)' 권한을 요청하지 않으므로 iOS에서는 광고 식별자(IDFA)에 접근하지 않으며, 이 경우 맞춤형 광고 제공이 제한될 수 있습니다. 아기 정보, 돌봄 일정, 체크인 기록, 공동 수행자 정보는 광고 SDK로 전송하지 않습니다. 광고 식별자는 기기 설정(iOS: 설정 > 개인정보 보호 및 보안 > 추적 / Android: 설정 > Google > 광고)에서 제한·재설정할 수 있습니다. AdMob 이용 과정에서 정보가 미국 등 Google 데이터 센터 소재 국가로 이전될 수 있습니다.

- **en:**
  The App requests ads with **personalised ads allowed**. Google may process the advertising identifier (Android Advertising ID), device information (model, OS, language and approximate location based on IP address), and ad impression and click records **to provide personalised ads**. Where a consent screen applies, Google UMP consent decides whether personalised ads are shown. The App does not request iOS App Tracking Transparency (ATT) permission and therefore does not access the IDFA on iOS; personalised ads on iOS may be limited in that case. Baby information, care schedules, check-in records and information about co-carers are **not sent to ad SDKs**. You can limit or reset the advertising identifier in device settings (iOS: Settings > Privacy & Security > Tracking; Android: Settings > Google > Ads). Information may be transferred to countries where Google data centres are located, including the USA, during AdMob use.

- **ja:**
  本アプリは**パーソナライズ広告を許可する設定**で広告をリクエストします。Google は、広告識別子（Android 広告 ID）、端末情報（機種・OS・言語、IP アドレスに基づく大まかな位置情報）、広告の表示・クリック記録を**パーソナライズ広告の提供目的**で処理することがあります。同意画面の対象地域では、Google UMP の同意結果に従います。本アプリは iOS の「App トラッキングの透明性（ATT）」の許可を求めないため、iOS では広告識別子（IDFA）にアクセスしません。この場合、パーソナライズ広告の提供が制限されることがあります。赤ちゃんの情報、お世話の予定、チェックインの記録、一緒に行ったメンバーの情報は、広告 SDK に送信しません。広告識別子は端末の設定（iOS: 設定 > プライバシーとセキュリティ > トラッキング / Android: 設定 > Google > 広告）で制限・リセットできます。AdMob の利用過程で、情報が米国など Google のデータセンターが所在する国に移転されることがあります。

- **es:**
  La App solicita anuncios **con personalización permitida**. Google puede tratar el identificador publicitario (ID de publicidad de Android), la información del dispositivo (modelo, sistema operativo, idioma y ubicación aproximada según la dirección IP) y los registros de impresiones y clics **para mostrar anuncios personalizados**. Cuando se aplique la pantalla de consentimiento, se seguirá la decisión de consentimiento de Google UMP. La App no solicita el permiso de Transparencia de Seguimiento de la App (ATT) de iOS, por lo que no accede al IDFA en iOS; en ese caso, la personalización de los anuncios en iOS puede estar limitada. La información del bebé, los horarios de cuidado, los registros de cuidado y la información de las personas que cuidan junto con el usuario **no se envían a los SDK de publicidad**. Puedes limitar o restablecer el identificador publicitario en los ajustes del dispositivo (iOS: Ajustes > Privacidad y seguridad > Seguimiento; Android: Ajustes > Google > Anuncios). Durante el uso de AdMob, la información puede transferirse a países donde se encuentran los centros de datos de Google, incluidos los EE. UU.

### 3-2. 제4조 UMP 목록 문단 (ko :93 / en :95 / ja :99 / es :95)

- **ko:** 앱은 맞춤형 광고 허용 설정으로 광고를 요청하며, 광고 제공 여부와 방식은 동의 상태(동의 화면 대상 지역) 및 기기 설정에 따릅니다. 동의 화면 대상이 아닌 지역의 이용자에게는 동의 화면이 표시되지 않습니다.
- **en:** The App requests ads with personalised ads allowed; whether and how personalised ads are shown follows your consent status (where a consent screen applies) and your device settings. Users in regions where the consent screen does not apply will not see it.
- **ja:** 本アプリはパーソナライズ広告を許可する設定で広告をリクエストし、広告の表示可否と方法は同意の状況（同意画面の対象地域の場合）と端末の設定に従います。同意画面の対象外の地域の利用者には、同意画面は表示されません。
- **es:** La App solicita anuncios con personalización permitida; si se muestran anuncios personalizados depende de tu consentimiento (cuando se aplique la pantalla de consentimiento) y de los ajustes del dispositivo. Las personas usuarias de regiones en las que no se aplica la pantalla de consentimiento no la verán.

### 3-3. 제6조 광고 문장 (ko :120 / en :108 / ja :107 / es :109)

- **ko:** 광고는 맞춤형 광고 허용 설정으로 요청하며, 맞춤형 광고를 원하지 않으면 아래 4번의 방법으로 거부할 수 있습니다. 광고 관련 Google의 정책은 https://policies.google.com/technologies/ads 에서 확인할 수 있습니다.
- **en:** Ads are requested with personalised ads allowed. If you do not want personalised ads, you can opt out as described in section 4 below. Google's ad policies are available at https://policies.google.com/technologies/ads
- **ja:** 広告はパーソナライズ広告を許可する設定でリクエストします。パーソナライズ広告を希望しない場合は、下記 4 の方法で拒否できます。広告に関する Google のポリシーは https://policies.google.com/technologies/ads で確認できます。
- **es:** Los anuncios se solicitan con personalización permitida. Si no deseas anuncios personalizados, puedes rechazarlos como se describe en el apartado 4. Las políticas publicitarias de Google están disponibles en https://policies.google.com/technologies/ads

### 3-4. 제11조 11.2 / 11.3 (ko 기준, 나머지 언어는 같은 구조로 번역)

- 11.2 행: "광고 표시(맞춤형 포함) 및 기기 저장·접근 | 광고 식별자, 기기 정보, 광고 노출·클릭 기록 | 동의 (EU ePrivacy 지침 제5조 제3항, IAB TCF 동의) (제6조 제1항 (a))"
- 11.3: "**11.3 광고 사업자.** Google LLC는 광고 제공 과정에서 정보를 독립된 관리자로서 처리합니다. 기기 저장·접근 및 광고 표시(맞춤형 포함)는 광고 동의 화면에서 이용자가 선택한 내용을 따릅니다. 동의 전에는 광고를 요청하지 않습니다."

---

## 4. 광고 거부 방법 (제6조에 추가할 안내)

- **Android:** 설정 > Google > 광고 > "광고 맞춤설정 끄기" 또는 "광고 ID 삭제" (메뉴 이름은 기기·OS 버전에 따라 다를 수 있음)
- **iOS:** 설정 > 개인정보 보호 및 보안 > 추적 > "앱이 추적 요청하도록 허용" 끄기. 같은 화면 또는 설정의 Apple 광고 항목에서 맞춤형 광고 끄기 (메뉴 이름은 OS 버전에 따라 다를 수 있음)
- **Google 광고 설정:** https://adssettings.google.com
- **EEA·영국 등 해당 지역:** 설정 탭 '광고 개인정보 옵션'에서 광고 동의 선택 변경 (기존 문구 유지)
- 맞춤형 광고를 거부해도 앱의 기본 기능은 그대로 이용할 수 있습니다. 광고 자체를 없애려면 유료 영구 이용권(출시 시 제공 시)을 이용할 수 있습니다.

---

## 5. 변경하지 않는 것

- 수집 항목(아기 정보·일정·체크인·공동 수행자·알림 설정·푸시 토큰·기기 언어·공간 시간대)은 변경 없음.
- 처리위탁 목록(Supabase, Expo, Google Gmail·FCM, Apple) 변경 없음. Google AdMob 항목은 기존 표에 있음.
- 추적 여부: "추적 아님" 유지 (ATT 없음, IDFA 미접근, 타 회사 데이터 결합 없음). 단 5-1 조건 참고.

---

## 6. 사용자 수동 체크리스트

> 아래 항목은 사용자가 콘솔에서 직접 한다. 앱 코드는 건드리지 않는다.

### 6-1. App Store Connect — 앱 개인정보 (App Privacy)
- [ ] 기기 ID: "서드파티 광고" 목적 유지, "추적에 사용: 아니오" 유지 (근거: IDFA 미접근·ATT 미요청).
- [ ] 사용 데이터 > 광고 데이터·제품 상호작용: "서드파티 광고" 유지, 추적 아니오 유지.
- [ ] **ATT 재판정 조건:** Google이 iOS에서 광고 데이터를 타사 데이터와 결합해 맞춤형 광고에 쓴다고 판단되면 Apple 정의상 "추적"에 해당해 ATT가 필요해진다. 이 경우 선택지는 (1) ATT를 도입(네이티브 변경 + 새 빌드 필요, 새 런타임) 또는 (2) **iOS만 비맞춤형으로 되돌리기** (`AD_REQUEST_OPTIONS`를 iOS 분기로 `requestNonPersonalizedAdsOnly: true`, Android는 맞춤형 유지). (2)는 JS 변경이라 OTA 가능하나, DEV 재작업과 방침·라벨 재수정이 필요하다.
- [ ] 제출 전 "개인정보 보호 방침 URL"이 게시본(`https://yksoon.github.io/gatjidolbom/privacy.html`)과 일치하는지 확인.

### 6-2. Google Play Console
- [ ] 데이터 보안 > 데이터 유형 "기기 또는 기타 ID > 광고 ID", "기기 정보·IP 주소", "앱 상호작용": 수집 "예", 공유 "예"(Google AdMob), 목적에 **광고 또는 마케팅** 체크 (맞춤형 광고 포함). 전송 중 암호화 "예", 삭제 요청 "예" 유지.
- [ ] 앱 콘텐츠 > 광고 ID: 광고 ID 사용 "예", 광고 목적 설명을 "맞춤형 광고 허용 (광고 동의 상태 따름)"으로 갱신.
- [ ] 앱 콘텐츠 > 광고 포함 "예" 유지.
- [ ] 국가/지역 설정: EEA·영국·스위스 제외 상태 재확인 (OPEN-QUESTIONS O7). 제외하지 않으면 UMP 동의 흐름 점검 필요.

### 6-3. AdMob 콘솔
- [ ] 앱별 설정에서 **개인 맞춤 광고(맞춤형 광고) 허용** 상태 확인.
- [ ] 동의 메시지(UMP) 지역·문구 확인, 개인정보처리방침 URL 오타 정정 (OPEN-QUESTIONS O8).
- [ ] 광고 단위(실제 배너 ID)·앱 ID가 `src/config/ads.ts`·`app.json`과 일치하는지 확인.

### 6-4. 게시와 배포 순서
- [ ] `web-docs-ops`에 이 초안 경로를 넘겨 `privacy.*` / `terms.*` 게시 (`/gatjidolbom/`).
- [ ] 게시 URL 확인 후 설정 탭의 '광고 개인정보 옵션' 동작과 거부 방법 문구 확인.
- [ ] 게시 완료 후 production OTA 실행 (1.0.5 런타임 범위, 1.0.3·1.0.4 백포트 없음).
- [ ] OTA 적용 후 실기기에서 광고 요청(`[ads]` 로그)과 기기 설정 안내가 맞는지 확인.

---

## 7. 검토 메모 (법률 자문 아님)

- 구 초안 `docs/policy-drafts/privacy.*.md`(루트)와 `terms.*.md`(루트)는 이 변경 전 문구다. 게시에는 `2026-12-legal/` 전체본을 쓴다.
- 법률 검토 권장 항목 L4(광고 동의 상태 기록 근거)·L5(아기 정보 근거)는 OPEN-QUESTIONS.md에 그대로 둔다.
- 미국 주 규정(CCPA 등) Do Not Sell/Share 미해당 근거는 OPEN-QUESTIONS.md M1에 기록했다.
