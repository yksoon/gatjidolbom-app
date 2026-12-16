# 같이돌봄 용어 통일표 (ko · en · ja · es)

앱 문구(`src/i18n/locales/*.json`)와 스토어 문구(`store/aso/*.json`, `store/android/listing.*.md`)는 이 표를 따른다.
키 이름·플레이스홀더·복수형 키는 번역 대상이 아니며, 이 표는 값(문구)의 용어만 정한다.

## 핵심 용어

| 개념 | ko | en | ja | es | 비고 |
| --- | --- | --- | --- | --- | --- |
| 돌봄 (육아·살림 전반) | 돌봄 | care | ケア | cuidado | 앱 전체의 기본 단어. 아기 돌봄뿐 아니라 살림까지 포함 |
| 완료 (상태·명사) | 완료 | Done | 完了 | Hecho | 체크 완료 상태 |
| 완료하다 (동사·버튼) | 완료 | Done / Mark as done | 完了 | Completar | 버튼은 en `Done together`, es `Completar juntos` |
| 미완료 | 미완료 | Not done | 未完了 | Pendiente | 상태 표현. 되돌리기 버튼은 en `Undo`, es `Deshacer`, ja `未完了に戻す` |
| 함께 | 함께 | Together | 一緒に | Juntos | 공동 기록 표현 (예: 함께 완료 = Done together / 一緒に完了 / Completar juntos) |
| 오늘만 | 오늘만 | Today only | 今日だけ | Solo hoy | 캘린더 일정 반복 범위 |
| 돌봄 흐름 | 돌봄 흐름 | Care flow | ケアの流れ | Flujo de cuidados | 탭·리포트 이름. es는 복수형 유지 |
| 가족 공간 (공간) | 가족 공간 | family space | 家族スペース | espacio familiar | 두 사람이 함께 쓰는 기록 단위. 'care space'·ケアスペース·espacio de cuidado는 쓰지 않음 |
| 우리 가족 | 우리 가족 | Our family | 私たちの家族 | Nuestra familia | 설정·온보딩 기본 이름 |
| 양육자 / 돌봄 도우미 | 양육자 / 돌봄 도우미 | Parent / Caregiver | 養育者 / ケアヘルパー | Padre/madre / Cuidador/a | |
| 합의한 가중치 | 함께 정한 가중치 | Weights we agreed on | 一緒に決めた重み | Pesos acordados juntos | 기여도 계산 기준. 순위·승패 표현 금지 |
| 리액션 (마음 전하기) | 고마워·최고·야간 수고했어 | Thank you · You're the best · Thanks for the night shift | ありがとう・最高・夜間おつかれさま | Gracias · Eres el mejor · Gracias por la noche | 감사 표현 |
| 프리미엄 | 프리미엄 | Premium | プレミアム | Premium | 고유 이름 그대로 |
| 앱 이름 | 같이돌봄 | GatjiCare | いっしょ育児 | Crianza Juntos | 확정 표시 이름 (`store/aso/display-name-candidates.md`) |

## 미채택 표기 (사용 금지)
- **TogetherCare**: 미채택. 앱·스토어·문서 어디에도 쓰지 않는다. 확정 이름은 위 표의 앱 이름 행만 따른다.
- Shared Care, ともに育児, Juntos Cuidamos도 미채택(`store/aso/display-name-candidates.md` 참고).

## 말투·표기 규칙
- **en**: 짧고 따뜻한 평서문. 명령형 버튼은 1~2단어. "Done" 계열은 완료 상태, "Together" 계열은 공동 기록.
- **ja**: 기본은 ですます체 또는 명사형(버튼·라벨). 한자 표기 "一緒に"를 사용하고 히라가나 "いっしょに"는 쓰지 않는다. 앱 이름만 "いっしょ育児"(히라가나).
- **es**: 중립 **tuteo(tú)** 통일. vosotros(registrad·agradeceos·podréis 등)와 usted(envíe 등)·voseo 금지. 1인칭 복수(podemos, estamos)는 허용. 버튼 라벨은 길이를 줄여 쓴다(예: Usar correo, Deshacer, Inicio).
- **버튼 길이**: ko 대비 약 1.6배를 넘는 라벨은 짧은 대안을 쓴다(예: "Continue with email" → "Use email", "Mark as not done" → "Undo", "Go home" → "Home").
- **앱 이름 표기**: 스토어 제목에만 부제 추가(iOS `GatjiCare: Co-Parenting`, ja `いっしょ育児 - 夫婦の育児共有`, es `Crianza Juntos` / Play `Crianza Juntos: Agenda`). 앱 내부 표기는 확정 이름만 쓴다.
- **금지 표기**: TogetherCare 및 미채택 후보 이름, 순위·우승·경쟁 표현(점수판 느낌).
- **이모지·플레이스홀더**: `{{...}}` 값과 이모지(💛 👏 🌙 🌱 🎉)는 언어와 무관하게 그대로 둔다.

## 이번 점검에서 고친 항목 (2026-12-16)
- locales/es: vosotros·usted 형태 제거 (heroTitle, heroDesc, reaction_body, loading, sub_0, createdDesc, allDone), `cafe`→`café`, 긴 버튼 라벨 축약.
- locales/en: 버튼 라벨 축약(Done together, Undo, Leave, Turn on, Use email, Create, Start, Home, Open Settings), "Complete"→"Done" 통일.
- locales/ja: 재검토 후 3건 수정 (heroTitle 문체를 ます체로 통일, paywallBody 직역 투 정리, seed 가족 이름 "ハジュン家"). 키 전체 훑기 완료, 용어는 家族スペース·ケア·一緒に 기준 일치. 원어민 검토는 별도 필요.
- store/aso/aso.en.json·listing.en.md: "care space" → "family space".
- store/aso/aso.ja.json·listing.ja.md: ケアスペース → 家族スペース, いっしょに完了 → 一緒に完了.
- store/aso/aso.es.json·listing.es.md: "Flujo de cuidado" → "Flujo de cuidados".
- store/aso/display-name-candidates.md: TogetherCare·기타 후보를 '미채택'으로 정리.
