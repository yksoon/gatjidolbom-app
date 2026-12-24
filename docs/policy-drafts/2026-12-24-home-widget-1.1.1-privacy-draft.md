# 1.1.1 홈 화면 위젯 — 개인정보처리방침 변경 초안 (4개 언어, 게시 안 함)

- 작성일: 2026-12-24 · 대상: 1.1.1 (홈 화면 위젯 '다음 돌봄' 작은/중간 2종)
- 판정: **"개인정보처리방침 갱신 필요" = 예.** 위젯 인증 정보(토큰의 해시·계정 식별자·플랫폼·사용 시각)가 서버 테이블(`widget_tokens`)에 새로 저장되기 때문이다.
- 게시 위치: `https://yksoon.github.io/gatjidolbom/privacy.html` (ko/en/ja/es). 게시는 **사용자 승인 후 `web-docs-ops`에 위임**한다. 이 문서는 초안만 담는다.
- 기준 문서: `docs/policy-drafts/2026-12-legal/privacy.{ko,en,ja,es}.md` (개정 이력 마지막 2026-12-12).
- 구현 근거: SPEC.md `[DEV]` 위젯 토큰·`widget_tokens`·`[DOCS]` 항목. 실제 SQL(`supabase/migrations/0015_widget_tokens.sql`)과 `src/lib/widgetSync.ts`(teardown·ensureToken)를 2026-12-24에 대조해 맞췄다. 구현이 바뀌면 이 초안도 맞춘다.

## 1. 변경 위치 요약

| 위치 | 변경 |
| --- | --- |
| 제1조 수집 항목 | 위젯 인증 정보 추가 (토큰 해시·토큰과 연결된 계정 식별자(user_id)·플랫폼·등록/최근 사용 시각). 목적: 위젯에서 완료 처리 |
| 제1조 기기 내 정보 | 위젯 표시용 일정 제목·호칭·완료 목록을 **기기 안에만** 저장(서버 전송 없음) 안내 추가 |
| 제3조 보유 기간 | 위젯 인증 정보 보관·만료 규칙 추가 (90일 미사용 만료, 사용자당 최근 5개 유지) |
| 제6조 삭제 | 로그아웃 시 이 기기의 위젯 인증 정보 삭제, 회원 탈퇴 시 계정의 위젯 인증 정보 삭제, 기기 내 위젯 정보 삭제 명시 |
| 제2조 처리위탁 | 변경 없음 (기존 수탁사 Supabase에 저장. 새 수탁사 없음) |
| 제10조 개정 이력 | 2026년 12월 24일 항목 추가 |

신규 수집 목적의 제3자 제공·광고·추적 용도는 **없다.**

## 2. 조항 문안 (ko, 기준)

**제1조 (추가 항목)**
- 홈 화면 위젯 인증 정보: 위젯 전용 인증 토큰의 해시값(원문은 저장하지 않음), 토큰과 연결된 계정 식별자(user_id), 기기 플랫폼(iOS 또는 Android), 등록 시각, 최근 사용 시각 — 목적: 홈 화면 위젯에서 돌봄 완료 처리
- 기기 내 위젯 정보: 오늘부터 7일간의 일정 제목·호칭·완료 목록 — 기기 안에만 저장하며 서버로 전송하지 않음. 목적: 위젯 화면 표시

**제3조 (위젯 인증 정보의 보관)**
- 로그아웃 시 이 기기의 위젯 인증 정보를 삭제하고, 서버에 해당 토큰의 폐기를 요청합니다. 회원 탈퇴 시 해당 계정의 위젯 인증 정보를 모두 삭제합니다.
- 오프라인 상태에서 로그아웃한 경우 폐기 요청이 완료되지 않아 서버의 해시값이 남을 수 있습니다. 이 해시값은 90일 동안 사용되지 않으면 효력이 없어지며, 다음 위젯 등록 시 본인의 90일 지난 인증 정보는 삭제합니다.
- 위젯 인증 정보는 사용자당 최근 5개까지만 유지하며, 위젯을 등록할 때 그보다 오래된 항목은 삭제합니다.
- 기기 안의 위젯 정보는 로그아웃 시 즉시 삭제합니다.

**제6조 (추가 삭제 방법)**
- 로그아웃 시 이 기기의 위젯 인증 정보와 기기 안의 위젯 정보가 삭제되며, 회원 탈퇴 시 계정의 위젯 인증 정보가 모두 삭제됩니다. 위젯 자체는 기기의 홈 화면에서 직접 제거할 수 있습니다.

**제10조 개정 이력 (추가 문장)**
- 2026년 12월 24일 — 홈 화면 위젯 인증 정보(토큰 해시·계정 식별자·플랫폼·등록/최근 사용 시각) 및 기기 내 위젯 정보 추가, 보관·삭제 규칙 추가

## 3. 영문 (en)

**Art. 1 (added items)**
- Home screen widget authentication data: a hash of the widget-only token (the token itself is not stored), the account identifier (user_id) linked to the token, device platform (iOS or Android), registration time, and last-used time. Purpose: to mark care as done from the home screen widget.
- On-device widget data: care item titles, names of the people involved, and completion lists for the next 7 days. Kept only on your device and not sent to our servers. Purpose: to display the widget.

**Art. 3 (retention of widget authentication data)**
- When you log out, the widget authentication data on that device is deleted and we ask the server to revoke the token. When you delete your account, all widget authentication data for that account is deleted.
- If you log out while offline, the revocation request may not complete and the hash may remain on the server. It expires after 90 days without use, and when you register a new widget, your own entries older than 90 days are deleted.
- We keep at most the 5 most recent widget authentication entries per user; when you register a widget, older entries are deleted.
- On-device widget data is deleted immediately when you log out.

**Art. 6 (additional deletion)**
- When you log out, the widget authentication data and on-device widget data on that device are deleted. When you delete your account, all widget authentication data for that account is deleted. You can remove the widget from your home screen at any time.

**Revision history (added)**
- December 24, 2026 — Added home screen widget authentication data (token hash, account identifier, platform, registration and last-used times) and on-device widget data, with retention and deletion rules.

## 4. 일본어 (ja)

**第1条（追加項目）**
- ホーム画面ウィジェットの認証情報：ウィジェット専用の認証トークンのハッシュ値（トークン本体は保存しません）、トークンに紐づくアカウント識別子（user_id）、端末のプラットフォーム（iOSまたはAndroid）、登録日時、最終利用日時。目的：ホーム画面のウィジェットからケアの完了を処理するため。
- 端末内のウィジェット情報：今日から7日分の予定のタイトル・呼び名・完了一覧。端末内にのみ保存し、サーバーへは送信しません。目的：ウィジェットの表示。

**第3条（ウィジェット認証情報の保管）**
- ログアウト時は、この端末のウィジェット認証情報を削除し、サーバーにそのトークンの無効化を依頼します。退会時は、そのアカウントのウィジェット認証情報をすべて削除します。
- オフラインでログアウトした場合は無効化の依頼が完了せず、サーバー上のハッシュ値が残ることがあります。ただし90日間利用がないと無効になり、次回ウィジェット登録時に本人の90日を超えた情報を削除します。
- ウィジェット認証情報はアカウントごとに最新5件までを保持し、登録時にそれより古い情報を削除します。
- 端末内のウィジェット情報は、ログアウト時に直ちに削除します。

**第6条（追加の削除方法）**
- ログアウト時は、この端末のウィジェット認証情報と端末内のウィジェット情報が削除されます。退会時は、そのアカウントのウィジェット認証情報がすべて削除されます。ウィジェットはホーム画面から直接削除できます。

**改定履歴（追加）**
- 2026年12月24日 — ホーム画面ウィジェットの認証情報（トークンのハッシュ値・アカウント識別子・プラットフォーム・登録日時・最終利用日時）と端末内のウィジェット情報を追加し、保管・削除の規則を追加

## 5. 스페인어 (es)

**Art. 1 (datos añadidos)**
- Datos de autenticación del widget de inicio: hash del token exclusivo del widget (el token en sí no se guarda), identificador de la cuenta (user_id) vinculado al token, plataforma del dispositivo (iOS o Android), fecha de registro y fecha del último uso. Finalidad: marcar cuidados como hechos desde el widget de la pantalla de inicio.
- Datos del widget en el dispositivo: títulos de los planes, nombres de las personas y listas de completados de los próximos 7 días. Se guardan solo en tu dispositivo y no se envían a nuestros servidores. Finalidad: mostrar el widget.

**Art. 3 (conservación de los datos de autenticación del widget)**
- Al cerrar sesión, se eliminan los datos de autenticación del widget de ese dispositivo y pedimos al servidor que revoque el token. Al darte de baja, se eliminan todos los datos de autenticación del widget de esa cuenta.
- Si cierras sesión sin conexión, la solicitud de revocación puede no completarse y el hash puede permanecer en el servidor. Caduca tras 90 días sin uso y, al registrar un nuevo widget, se eliminan tus registros de más de 90 días.
- Solo conservamos como máximo los 5 registros de autenticación del widget más recientes por usuario; al registrar un widget, se eliminan los más antiguos.
- Los datos del widget en el dispositivo se eliminan de inmediato al cerrar sesión.

**Art. 6 (eliminación adicional)**
- Al cerrar sesión se eliminan los datos de autenticación del widget y los datos del widget en ese dispositivo. Al darte de baja se eliminan todos los datos de autenticación del widget de la cuenta. Puedes quitar el widget de la pantalla de inicio en cualquier momento.

**Historial de revisiones (añadido)**
- 24 de diciembre de 2026 — Se añadieron los datos de autenticación del widget de inicio (hash del token, identificador de cuenta, plataforma, fechas de registro y último uso) y los datos del widget en el dispositivo, con reglas de conservación y eliminación.

## 6. 확인 필요 (사용자·QA)
1. **앱 권한:** Android 위젯 추가에 새 권한이 필요한지 확인(manifest 권한 목록 보고 항목). 새 권한이 생기면 제7조 문구도 갱신.
2. **스토어 신고 양식:** ASC 앱 개인정보 라벨과 Play 데이터 보안 양식에서 위젯 인증 토큰 해시·계정 식별자를 기존 '사용자 식별자/앱 기능' 범주로 볼 수 있는지 대조. 신규 수집 목적이 추가되므로 재신고 필요 여부를 판단.
3. **삭제 로직 일치 (2026-12-24 코드 대조 완료):** `0015_widget_tokens.sql`의 `register_widget_token`(90일 지난 본인 행 삭제, 사용자당 5개 유지)·`_widget_user`(90일 미사용 무효)·`revoke_widget_token`과 `widgetSync.ts` `teardown`을 대조했다. 온라인 로그아웃은 서버 행을 폐기하고, 오프라인 로그아웃은 폐기 RPC가 실패(3초 타임아웃 후 무시)하므로 해시가 90일 만료까지 남을 수 있다. 이 사실을 제3조에 반영했다. 기타 저장 컬럼 중 누락은 user_id 하나였고 반영했다. 법률 검수 전 확정 전 상태.
4. **영문·일문·스페인어 법률 검수:** 번역은 초안이므로 기존 방침 번역본과 용어(토큰·위젯) 통일 필요.
