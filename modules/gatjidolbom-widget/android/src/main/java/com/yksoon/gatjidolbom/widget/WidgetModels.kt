package com.yksoon.gatjidolbom.widget

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import org.json.JSONObject

/** 앱(src/domain/widgetSnapshot.ts)이 미리 펼친 스냅샷 v2. 위젯은 반복 규칙을 계산하지 않는다. minSdk 24 라 java.time 을 쓰지 않는다. */
data class WItem(val id: String, val emoji: String, val start: String, val end: String?, val nextDay: Boolean, val title: String)
data class WDay(val date: String, val items: List<WItem>, val doneIds: List<String>)
data class WSnapshot(val loadedAtMs: Long, val timeZone: String, val lang: String, val meName: String, val days: List<WDay>) {
  val zone: TimeZone get() = TimeZone.getTimeZone(timeZone.takeIf { TimeZone.getAvailableIDs().contains(it) } ?: "Asia/Seoul")

  companion object {
    const val SUPPORTED_VERSION = 2

    fun parse(json: String): WSnapshot? = try {
      val o = JSONObject(json)
      if (o.optInt("version") != SUPPORTED_VERSION) null
      else {
        val days = o.getJSONArray("days")
        WSnapshot(
          loadedAtMs = parseIso(o.optString("loadedAt")),
          timeZone = o.optString("timeZone", "Asia/Seoul"),
          lang = o.optString("lang", ""),
          meName = o.optString("meName", ""),
          days = (0 until days.length()).map { di ->
            val d = days.getJSONObject(di)
            val items = d.getJSONArray("items")
            val done = d.getJSONArray("doneIds")
            WDay(
              date = d.getString("date"),
              items = (0 until items.length()).map { ii ->
                val i = items.getJSONObject(ii)
                WItem(i.getString("id"), i.optString("emoji"), i.getString("start"), if (i.isNull("end")) null else i.getString("end"), i.optBoolean("nextDay"), i.optString("title"))
              },
              doneIds = (0 until done.length()).map { done.getString(it) },
            )
          },
        )
      }
    } catch (e: Exception) {
      null
    }

    /** ISO8601 'yyyy-MM-ddTHH:mm:ss(.SSS)Z' (UTC) */
    private fun parseIso(s: String): Long {
      for (p in arrayOf("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", "yyyy-MM-dd'T'HH:mm:ss'Z'")) {
        try {
          val f = SimpleDateFormat(p, Locale.US)
          f.timeZone = TimeZone.getTimeZone("UTC")
          return f.parse(s)?.time ?: continue
        } catch (e: Exception) {
          // 다음 형식
        }
      }
      return 0L
    }
  }
}

/** 서버에서 받은(또는 위젯이 완료시킨) 오늘 완료 목록. 앱 스냅샷보다 더 최신인 쪽 전체를 쓴다(합집합 금지). */
data class DoneCache(val date: String, val atMs: Long, val doneIds: List<String>)

enum class TransientKind { SAVING, DONE, ALREADY, FAILED, REFRESH }
data class Transient(val kind: TransientKind, val itemId: String, val title: String, val atMs: Long)

/** src/domain/widgetSnapshot.ts 의 pickWidgetNext 와 같은 규칙(공용 벡터: src/__fixtures__/widgetPickVectors.json). */
object Rules {
  /** 끝난 지 이 시간(분) 이내의 미완료 일정은 위젯에서 아직 완료할 수 있다. */
  const val PASSED_GRACE_MINUTES = 60
  const val THEN_MAX = 3

  fun minutes(hhmm: String): Int {
    val p = hhmm.split(":")
    return if (p.size >= 2) (p[0].toIntOrNull() ?: 0) * 60 + (p[1].toIntOrNull() ?: 0) else 0
  }

  /** 끝나는 분(배타). 정시 일정은 시작 1분 뒤. */
  fun endMinute(i: WItem): Int = if (i.end == null) minutes(i.start) + 1 else minutes(i.end) + (if (i.nextDay) 1440 else 0)

  data class Pick(val next: WItem?, val late: Boolean, val then: List<WItem>)

  fun pick(items: List<WItem>, doneIds: Set<String>, nowMinute: Int, grace: Int = PASSED_GRACE_MINUTES): Pick {
    val pending = items.filter { it.id !in doneIds }
    val upcoming = pending.filter { endMinute(it) > nowMinute }
    val passed = pending.filter { endMinute(it) <= nowMinute }
    val recent = passed.filter { nowMinute < endMinute(it) + grace }
    var next: WItem? = null
    var late = false
    if (recent.isNotEmpty()) { next = recent.first(); late = true }
    else if (upcoming.isNotEmpty()) next = upcoming.first()
    else if (passed.isNotEmpty()) { next = passed.last(); late = true }
    return Pick(next, late, upcoming.filter { it.id != next?.id }.take(THEN_MAX))
  }

  fun dateKey(ms: Long, zone: TimeZone): String {
    val f = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    f.timeZone = zone
    return f.format(ms)
  }

  fun minuteOfDay(ms: Long, zone: TimeZone): Int {
    val c = Calendar.getInstance(zone)
    c.timeInMillis = ms
    return c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE)
  }

  fun timeLabel(ms: Long, zone: TimeZone): String {
    val m = minuteOfDay(ms, zone)
    return "%02d:%02d".format(Locale.US, m / 60, m % 60)
  }

  /** ref 가 속한 날(공간 시간대)의 'HH:mm' 절대 시각. */
  fun atOnDay(ref: Long, hhmm: String, zone: TimeZone): Long {
    val c = Calendar.getInstance(zone)
    c.timeInMillis = ref
    val m = minutes(hhmm)
    c.set(Calendar.HOUR_OF_DAY, (m / 60) % 24)
    c.set(Calendar.MINUTE, m % 60)
    c.set(Calendar.SECOND, 0)
    c.set(Calendar.MILLISECOND, 0)
    return c.timeInMillis
  }

  /** 공간 시간대의 다음 자정. */
  fun nextMidnight(ref: Long, zone: TimeZone): Long {
    val c = Calendar.getInstance(zone)
    c.timeInMillis = ref
    c.add(Calendar.DAY_OF_MONTH, 1)
    c.set(Calendar.HOUR_OF_DAY, 0)
    c.set(Calendar.MINUTE, 0)
    c.set(Calendar.SECOND, 0)
    c.set(Calendar.MILLISECOND, 0)
    return c.timeInMillis
  }
}
