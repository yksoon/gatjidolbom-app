package com.yksoon.gatjidolbom.widget

import android.content.Context

sealed class CareState {
  object LoggedOut : CareState()
  object OpenOnce : CareState()
  object Rest : CareState()
  data class AllDone(val total: Int) : CareState()
  data class JustDone(val title: String, val time: String) : CareState()
  data class Next(val item: WItem, val late: Boolean, val then: List<WItem>, val done: Int, val total: Int, val note: Note?, val saving: Boolean) : CareState()
  enum class Note { SAVE_FAILED, OPEN_TO_REFRESH }
}

data class CareModel(val state: CareState, val strings: WStrings, val meName: String)

object CareStateBuilder {
  const val SAVING_TTL_MS = 15_000L
  const val DONE_SHOW_MS = 2_000L
  const val NOTE_TTL_MS = 60_000L

  fun build(c: Context, nowMs: Long): CareModel {
    val snap = WidgetStore.snapshot(c) ?: return CareModel(CareState.LoggedOut, WStrings.of(null), "")
    val s = WStrings.of(snap.lang)
    fun model(st: CareState) = CareModel(st, s, snap.meName)
    val zone = snap.zone
    val today = Rules.dateKey(nowMs, zone)
    val day = snap.days.firstOrNull { it.date == today } ?: return model(CareState.OpenOnce)

    val hidden = WidgetStore.hiddenIds(c, today)
    val items = day.items.filter { it.id !in hidden }
    // 완료 목록은 더 최신인 쪽 전체(합집합 금지)
    var doneIds = day.doneIds.toSet()
    WidgetStore.done(c)?.let { if (it.date == today && it.atMs > snap.loadedAtMs) doneIds = it.doneIds.toSet() }
    val t = WidgetStore.transient(c)

    if (t != null && (t.kind == TransientKind.DONE || t.kind == TransientKind.ALREADY) && nowMs >= t.atMs && nowMs - t.atMs < DONE_SHOW_MS) {
      return model(CareState.JustDone(t.title, Rules.timeLabel(t.atMs, zone)))
    }
    if (items.isEmpty()) return model(CareState.Rest)
    val total = items.size
    val done = items.count { it.id in doneIds }
    val pick = Rules.pick(items, doneIds, Rules.minuteOfDay(nowMs, zone))
    val next = pick.next ?: return model(CareState.AllDone(total))
    var note: CareState.Note? = null
    var saving = false
    if (t != null) {
      if (t.kind == TransientKind.SAVING && nowMs - t.atMs < SAVING_TTL_MS) saving = true
      if (t.kind == TransientKind.FAILED && nowMs - t.atMs < NOTE_TTL_MS) note = CareState.Note.SAVE_FAILED
      if (t.kind == TransientKind.REFRESH && nowMs - t.atMs < NOTE_TTL_MS) note = CareState.Note.OPEN_TO_REFRESH
    }
    return model(CareState.Next(next, pick.late, pick.then, done, total, note, saving))
  }

  /** 다음에 화면이 바뀌는 시각(일정 시작·끝·끝+60분, 공간 시간대 자정+1분). 없으면 null. */
  fun nextBoundary(c: Context, nowMs: Long): Long? {
    val snap = WidgetStore.snapshot(c) ?: return null
    val zone = snap.zone
    val today = Rules.dateKey(nowMs, zone)
    val times = mutableListOf(Rules.nextMidnight(nowMs, zone) + 60_000L)
    snap.days.firstOrNull { it.date == today }?.items?.forEach { i ->
      val start = Rules.atOnDay(nowMs, i.start, zone)
      var end = start + 60_000L
      if (i.end != null) end = Rules.atOnDay(nowMs, i.end, zone) + (if (i.nextDay) 86_400_000L else 0L)
      times += listOf(start, end, end + Rules.PASSED_GRACE_MINUTES * 60_000L)
    }
    return times.filter { it > nowMs }.minOrNull()
  }
}
