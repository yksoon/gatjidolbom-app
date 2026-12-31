package com.yksoon.gatjidolbom.shortcuts

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.os.Build
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class ShortcutRecord : Record {
  @Field var id: String = ""
  @Field var title: String = ""
  @Field var subtitle: String? = null
  @Field var params: Map<String, String> = emptyMap()
}

/** 눌린 바로가기를 JS 가 가져갈 때까지 보관(프로세스 메모리 전용). */
internal object ShortcutPending {
  const val ACTION = "com.yksoon.gatjidolbom.SHORTCUT_DONE"
  private const val PREFIX = "gdb_"
  @Volatile private var params: Map<String, String>? = null

  /** 바로가기 intent 이면 params 를 보관하고 intent 에서 지운다(액티비티 재생성 때 되살아나지 않게). */
  @Synchronized
  fun capture(intent: Intent?): Boolean {
    if (intent == null || intent.action != ACTION) return false
    // 최근 앱 목록에서 복귀(프로세스 복원 포함)한 경우의 옛 intent 는 처리하지 않는다.
    val fromHistory = (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0
    val extras = intent.extras
    val out = HashMap<String, String>()
    extras?.keySet()?.forEach { k ->
      if (k.startsWith(PREFIX)) extras.getString(k)?.let { out[k.removePrefix(PREFIX)] = it }
    }
    intent.action = null
    extras?.keySet()?.toList()?.forEach { if (it.startsWith(PREFIX)) intent.removeExtra(it) }
    if (fromHistory || out.isEmpty()) return false
    params = out
    return true
  }

  @Synchronized fun take(): Map<String, String>? { val p = params; params = null; return p }
  @Synchronized fun clear() { params = null }
  fun putExtras(intent: Intent, p: Map<String, String>) { p.forEach { (k, v) -> intent.putExtra(PREFIX + k, v) } }
}

/** 앱 아이콘 길게 누르기 바로가기 브리지 (Android 동적 바로가기, API 25+. 그 미만은 no-op). */
class GatjidolbomShortcutsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun manager(): ShortcutManager? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N_MR1) context.getSystemService(ShortcutManager::class.java) else null

  override fun definition() = ModuleDefinition {
    Name("GatjidolbomShortcuts")
    Events("onShortcut")

    AsyncFunction("setItems") { items: List<ShortcutRecord> ->
      val sm = manager() ?: return@AsyncFunction
      val component = context.packageManager.getLaunchIntentForPackage(context.packageName)?.component ?: return@AsyncFunction
      val list = items.take(2).mapIndexed { index, it ->
        val intent = Intent().setComponent(component).setAction(ShortcutPending.ACTION)
        ShortcutPending.putExtras(intent, it.params)
        ShortcutInfo.Builder(context, it.id)
          .setShortLabel(it.title)
          .setLongLabel(if (it.subtitle.isNullOrEmpty()) it.title else "${it.title} · ${it.subtitle}")
          .setRank(index)
          .setIntent(intent)
          .build()
      }
      sm.dynamicShortcuts = list
    }

    AsyncFunction("clear") {
      ShortcutPending.clear()
      manager()?.removeAllDynamicShortcuts()
    }

    AsyncFunction("consumePending") {
      // 앱이 꺼진 상태에서 시작된 경우: 액티비티의 시작 intent 에서 한 번만 가져간다.
      val activity: Activity? = appContext.currentActivity
      ShortcutPending.capture(activity?.intent)
      ShortcutPending.take()
    }

    OnNewIntent { intent ->
      if (ShortcutPending.capture(intent)) sendEvent("onShortcut", emptyMap<String, Any?>())
    }
  }
}
