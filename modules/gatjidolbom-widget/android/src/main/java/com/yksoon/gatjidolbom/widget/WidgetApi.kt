package com.yksoon.gatjidolbom.widget

import android.content.Context
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONArray
import org.json.JSONObject

enum class CompleteStatus { OK, ALREADY, GONE, STALE, UNAUTHORIZED, FAILED }
data class CompleteResult(val status: CompleteStatus, val doneIds: List<String>?, val date: String? = null)

/** 위젯 전용 RPC. publishable 키 + 토큰만 쓴다(앱 로그인 세션은 위젯과 공유하지 않는다). 타임아웃 5초, 자동 재시도 없음. */
object WidgetApi {
  const val TIMEOUT_MS = 5000

  private fun call(c: Context, fn: String, body: JSONObject): JSONObject? {
    val (base, key) = WidgetStore.config(c) ?: return null
    var conn: HttpURLConnection? = null
    return try {
      conn = (URL("$base/rest/v1/rpc/$fn").openConnection() as HttpURLConnection).apply {
        requestMethod = "POST"
        connectTimeout = TIMEOUT_MS
        readTimeout = TIMEOUT_MS
        doOutput = true
        setRequestProperty("apikey", key)
        setRequestProperty("Content-Type", "application/json")
      }
      conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
      if (conn.responseCode != 200) null else JSONObject(conn.inputStream.bufferedReader().use { it.readText() })
    } catch (e: Exception) {
      null
    } finally {
      conn?.disconnect()
    }
  }

  private fun parse(o: JSONObject?): CompleteResult {
    if (o == null) return CompleteResult(CompleteStatus.FAILED, null)
    val st = when (o.optString("status")) {
      "ok" -> CompleteStatus.OK
      "already" -> CompleteStatus.ALREADY
      "gone" -> CompleteStatus.GONE
      "stale" -> CompleteStatus.STALE
      "unauthorized" -> CompleteStatus.UNAUTHORIZED
      else -> CompleteStatus.FAILED
    }
    val a: JSONArray? = o.optJSONArray("done_ids")
    return CompleteResult(st, a?.let { (0 until it.length()).map { i -> it.getString(i) } }, o.optString("date").takeIf { it.isNotEmpty() })
  }

  fun doneIds(c: Context): CompleteResult {
    val token = WidgetStore.readToken(c) ?: return CompleteResult(CompleteStatus.UNAUTHORIZED, null)
    return parse(call(c, "widget_done_ids", JSONObject().put("p_token", token)))
  }

  fun complete(c: Context, itemId: String, date: String): CompleteResult {
    val token = WidgetStore.readToken(c) ?: return CompleteResult(CompleteStatus.UNAUTHORIZED, null)
    return parse(call(c, "widget_complete", JSONObject().put("p_token", token).put("p_item_id", itemId).put("p_date", date)))
  }
}
