package com.yksoon.gatjidolbom.widget

import java.util.Locale

/** 위젯 문구(ko / en / ja / es). 앱 문구와 같은 뜻을 쓴다. */
class WStrings(
  val upNext: String, val then: String, val today: String, val done: String, val late: String, val justDone: String,
  val already: String, val saving: String, val allDone: String, val restDay: String, val loginPlease: String,
  val tapToOpen: String, val openOnce: String, val saveFailed: String, val openToRefresh: String,
) {
  fun progress(d: Int, t: Int) = "$today $d/$t"
  fun doneLabel(title: String) = "$title $done"

  companion object {
    private val ko = WStrings("다음 순서", "이어서", "오늘", "완료", "시간 지났어요", "완료했어요", "이미 완료했어요", "저장 중이에요", "모두 함께 해냈어요", "오늘은 쉬어가는 날이에요", "로그인해 주세요", "눌러서 앱 열기", "앱을 한 번 열어 주세요", "저장하지 못했어요. 다시 눌러 주세요", "앱을 열어 새로고침해 주세요")
    private val en = WStrings("Up next", "Then", "Today", "Done", "Time passed", "Done", "Already done", "Saving", "All done together", "Today is a rest day", "Please log in", "Tap to open", "Open the app once", "Couldn't save. Tap again", "Open the app to refresh")
    private val ja = WStrings("次の順番", "このあと", "今日", "完了", "時間が過ぎました", "完了しました", "すでに完了しています", "保存中です", "一緒にやり遂げました", "今日はお休みの日です", "ログインしてください", "タップして開く", "アプリを一度開いてください", "保存できませんでした。もう一度押してください", "アプリを開いて更新してください")
    private val es = WStrings("Próximo", "Después", "Hoy", "Hecho", "Ya pasó la hora", "Hecho", "Ya está hecho", "Guardando", "Todo hecho juntos", "Hoy es un día de descanso", "Inicia sesión", "Toca para abrir", "Abre la app una vez", "No se guardó. Toca de nuevo", "Abre la app para actualizar")

    fun of(lang: String?): WStrings = when ((lang ?: "").take(2)) {
      "ko" -> ko; "en" -> en; "ja" -> ja; "es" -> es
      else -> when (Locale.getDefault().language) { "en" -> en; "ja" -> ja; "es" -> es; else -> ko }
    }
  }
}
