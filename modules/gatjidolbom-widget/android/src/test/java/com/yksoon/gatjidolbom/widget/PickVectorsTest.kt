package com.yksoon.gatjidolbom.widget

import java.io.File
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test

/** 공용 벡터(src/__fixtures__/widgetPickVectors.json)로 JS·Swift 와 같은 선정 결과가 나오는지 확인한다. */
class PickVectorsTest {
  private fun fixture(): JSONObject {
    var dir: File? = File("").absoluteFile
    while (dir != null && !File(dir, "src/__fixtures__/widgetPickVectors.json").exists()) dir = dir.parentFile
    return JSONObject(File(dir!!, "src/__fixtures__/widgetPickVectors.json").readText())
  }

  @Test
  fun vectors() {
    val root = fixture()
    val grace = root.getInt("graceMinutes")
    assertEquals(grace, Rules.PASSED_GRACE_MINUTES)
    val cases = root.getJSONArray("cases")
    for (n in 0 until cases.length()) {
      val c = cases.getJSONObject(n)
      val items = c.getJSONArray("items").let { a ->
        (0 until a.length()).map { i ->
          val r = a.getJSONArray(i)
          WItem(r.getString(0), "", r.getString(1), if (r.isNull(2)) null else r.getString(2), r.getBoolean(3), r.getString(0))
        }
      }
      val done = c.getJSONArray("done").let { a -> (0 until a.length()).map { a.getString(it) }.toSet() }
      val p = Rules.pick(items, done, Rules.minutes(c.getString("now")), grace)
      val name = c.getString("name")
      assertEquals(name, if (c.isNull("next")) null else c.getString("next"), p.next?.id)
      assertEquals(name, c.getBoolean("late"), p.late)
      assertEquals(name, c.getJSONArray("then").let { a -> (0 until a.length()).map { a.getString(it) } }, p.then.map { it.id })
    }
  }
}
