import Foundation

/// 위젯 문구(ko / en / ja / es). 앱 문구와 같은 뜻을 쓴다.
struct Strings {
    let upNext, then, today, done, late, justDone, already, saving, allDone, restDay, loginPlease, tapToOpen, openOnce, saveFailed, openToRefresh: String
    let nextName, nextDesc, mediumName, mediumDesc: String

    func progress(_ d: Int, _ t: Int) -> String { "\(today) \(d)/\(t)" }
    func doneLabel(_ title: String) -> String { "\(title) \(done)" }

    static func resolve(_ lang: String?) -> Strings {
        switch (lang ?? "").prefix(2) {
        case "en": return en
        case "ja": return ja
        case "es": return es
        case "ko": return ko
        default:
            let sys = (Locale.preferredLanguages.first ?? "ko").prefix(2)
            switch sys { case "en": return en; case "ja": return ja; case "es": return es; default: return ko }
        }
    }

    static let ko = Strings(upNext: "다음 순서", then: "이어서", today: "오늘", done: "완료", late: "시간 지났어요", justDone: "완료했어요", already: "이미 완료했어요", saving: "저장 중이에요", allDone: "모두 함께 해냈어요", restDay: "오늘은 쉬어가는 날이에요", loginPlease: "로그인해 주세요", tapToOpen: "눌러서 앱 열기", openOnce: "앱을 한 번 열어 주세요", saveFailed: "저장하지 못했어요. 다시 눌러 주세요", openToRefresh: "앱을 열어 새로고침해 주세요", nextName: "다음 돌봄", nextDesc: "다음 돌봄", mediumName: "다음 돌봄과 이어지는 일정", mediumDesc: "다음 돌봄과 이어지는 일정")
    static let en = Strings(upNext: "Up next", then: "Then", today: "Today", done: "Done", late: "Time passed", justDone: "Done", already: "Already done", saving: "Saving", allDone: "All done together", restDay: "Today is a rest day", loginPlease: "Please log in", tapToOpen: "Tap to open", openOnce: "Open the app once", saveFailed: "Couldn't save. Tap again", openToRefresh: "Open the app to refresh", nextName: "Next care", nextDesc: "Next care", mediumName: "Next care & schedule", mediumDesc: "Next care & schedule")
    static let ja = Strings(upNext: "次の順番", then: "このあと", today: "今日", done: "完了", late: "時間が過ぎました", justDone: "完了しました", already: "すでに完了しています", saving: "保存中です", allDone: "一緒にやり遂げました", restDay: "今日はお休みの日です", loginPlease: "ログインしてください", tapToOpen: "タップして開く", openOnce: "アプリを一度開いてください", saveFailed: "保存できませんでした。もう一度押してください", openToRefresh: "アプリを開いて更新してください", nextName: "次のケア", nextDesc: "次のケア", mediumName: "次のケアと予定", mediumDesc: "次のケアと予定")
    static let es = Strings(upNext: "Próximo", then: "Después", today: "Hoy", done: "Hecho", late: "Ya pasó la hora", justDone: "Hecho", already: "Ya está hecho", saving: "Guardando", allDone: "Todo hecho juntos", restDay: "Hoy es un día de descanso", loginPlease: "Inicia sesión", tapToOpen: "Toca para abrir", openOnce: "Abre la app una vez", saveFailed: "No se guardó. Toca de nuevo", openToRefresh: "Abre la app para actualizar", nextName: "Próximo cuidado", nextDesc: "Próximo cuidado", mediumName: "Cuidado y agenda", mediumDesc: "Cuidado y agenda")
}
