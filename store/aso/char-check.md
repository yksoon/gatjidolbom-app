# ASO 글자수·바이트 검수표 (1.0.5, 다국어 1단계)

> 집계 방법: 작성자가 수기로 센 값이다. 이 작업 환경에서는 node를 실행할 수 없어 자동 실측을 하지 못했다.
> 한도에 충분히 여유를 두어 작성했다. QA(gatjidolbom-qa)는 `store/aso/aso.*.json`을 node로 읽어 아래 표와 대조하고, 차이가 나면 이 표를 고친다.
> 규칙: iOS 이름·부제 ≤30자, 키워드 ≤100바이트(UTF-8), 홍보 문구 ≤170자 · Play 제목 ≤30자, 짧은 설명 ≤80자, 긴 설명 ≤4000자, 릴리즈 노트 ≤500자.
> 키워드는 쉼표만 쓰고 공백을 넣지 않았다. 앱 이름 단어와 겹치지 않게 했다.

## iOS

| 필드 | ko | en | ja | es |
| --- | --- | --- | --- | --- |
| iosName (≤30자) | 같이돌봄 · 4자 | GatjiCare: Co-Parenting · 23자 | いっしょ育児 - 夫婦の育児共有 · 16자 | Crianza Juntos · 14자 |
| iosSubtitle (≤30자) | 부부가 함께 쓰는 육아 일정·분담 · 18자 | Shared baby care, with thanks · 29자 | 見えない家事と育児を感謝でつなぐ · 16자 | Agradece el cuidado invisible · 29자 |
| iosKeywords (≤100바이트) | 공동육아,육아,부부,육아일정,가족캘린더,육아분담,육아기록,신생아,아기 · **98바이트** | parents,family,calendar,baby,chores,newborn,schedule,couple,household,routine,planner · **85바이트** | 子育て,家事,家族,カレンダー,赤ちゃん,新生児,予定,分担 · **76바이트** | familia,calendario,bebé,tareas,hogar,rutina,neonato,pareja,horarios,reparto,cuidado · **84바이트** |
| iosPromoText (≤170자) | 42자 | 약 94자 | 45자 | 약 83자 |
| iosDescription (≤4000자) | 약 980자 | 약 1,250자 | 약 1,050자 | 약 1,300자 |

- 키워드 바이트 계산: ko·ja의 한 글자는 3바이트, es의 é·ó 등은 2바이트, 쉼표와 ASCII는 1바이트.
- 키워드 중복 검사: 이름 단어(en 'GatjiCare·Co-Parenting', ja '育児·共有'(夫婦の育児共有), es 'Crianza·Juntos')와 겹치는 키워드를 제거했다. ja에서는 '共有'를 빼 6바이트를 확보했다(ja 83→76바이트). en 'parents'는 'Parenting'과 어근이 다르므로 허용.

## Google Play

| 필드 | ko | en | ja | es |
| --- | --- | --- | --- | --- |
| playTitle (≤30자) | 같이돌봄 - 부부 육아 일정·분담 · 18자 | GatjiCare: Co-Parenting · 23자 | いっしょ育児 - 夫婦の育児共有 · 16자 | Crianza Juntos: Agenda · 22자 |
| playShort (≤80자) | 40자 | 약 66자 | 약 37자 | 74자 |
| playFull (≤4000자) | 약 1,000자 (문의 URL 포함) | 약 1,450자 | 약 1,000자 | 약 1,500자 |
| releaseNotes (≤500자) | 약 170자 | 약 300자 | 약 160자 | 약 280자 |

## 스크린샷 캡션 (5개, 한도는 표시 공간 기준)

- ko: 부부가 함께 보는 돌봄 / 오늘 한 돌봄을 버튼 한 번으로 / 일정은 함께 만들고 고쳐요 / 서로의 수고를 알아주는 돌봄 흐름 / 우리 가족만의 비공개 공간
- en: Care for each other, every day / Check off today's care in one tap / Plan childcare together / See how care flows through the day / A private space for your family
- ja: 見えない家事と育児を、ふたりで / 今日のケアを、ボタンひとつで記録 / 予定は、ふたりで一緒に作成 / ケアの流れを、やさしく振り返る / ふたりだけの非公開スペース
- es: Reconoce el cuidado invisible / Marca el cuidado de hoy con un toque / Planifica los cuidados en pareja / Mira el flujo de cuidado con calma / Un espacio privado para tu familia
- 주의: 캡션 길이는 기기 폭에 맞춰 줄바꿈되므로 DESIGN 단계에서 잘림을 확인한다(es가 가장 길다).

## 금지 표현 자가 점검 (4개 언어 전부)

- 최상급(最高·best·mejor·No.1·#1·1위·최고 등): 0건
- 가격·무료(무료·free·gratis·無料·₩·$·할인 등): 0건
- 경쟁사·타 브랜드명: 0건 (소셜 로그인 제공자 이름도 스토어 문구에는 넣지 않았다)
- 순위·승패·점수 표현: 0건 (it is not a scoreboard / 比べるためのアプリではありません / no es un marcador 등은 부정문으로만 사용)
- 이모지: 0건
- 스페인어 vosotros·voseo 형태: 0건 (tú 기준, 'decide con tu pareja' 형태로 수정 완료)

## 미완료 항목 (QA 확인 대상)

- 위 글자수·바이트 전부 node로 재측정 (특히 ko 키워드 98바이트, es 이름·부제 29자, en 부제 28자).
- 원어민 검수: 현재 문구는 작성자 초안이다. 2단계에서 `src/i18n/locales/{en,ja,es}.json`과 함께 원어민 리뷰를 받는다.
- ja 문구의 경어는 です/ます체로 통일했다(캡션 체언 종지 제외).
