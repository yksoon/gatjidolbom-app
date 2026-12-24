package com.yksoon.gatjidolbom.widget

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** 앱 → 위젯 브리지 (Android). noBackupFilesDir 에 스냅샷을 쓰고 Glance 위젯을 갱신한다. 토큰 원문은 JS 로 돌려주지 않는다. */
class GatjidolbomWidgetModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("GatjidolbomWidget")

    AsyncFunction("configure") { url: String, key: String -> WidgetStore.saveConfig(context, url, key) }

    AsyncFunction("saveSnapshot") { json: String -> WidgetStore.saveSnapshot(context, json) }

    AsyncFunction("storeToken") { token: String -> WidgetStore.storeToken(context, token) }

    AsyncFunction("getTokenInfo") {
      val hash = WidgetStore.tokenHash(context) ?: return@AsyncFunction null
      val map = mutableMapOf<String, Any?>("hash" to hash)
      WidgetStore.registeredAt(context)?.let { map["registeredAt"] = it.toDouble() }
      map
    }

    AsyncFunction("markTokenRegistered") { atMs: Double -> WidgetStore.markRegistered(context, atMs.toLong()) }

    AsyncFunction("lastCompletionAt") { WidgetStore.lastCompletionAt(context)?.toDouble() }

    AsyncFunction("clearAll") Coroutine { ->
      WidgetStore.clearAll(context)
      if (hasAnyWidget(context)) updateAllWidgets(context)
    }

    AsyncFunction("reload") Coroutine { ->
      if (hasAnyWidget(context)) {
        updateAllWidgets(context)
        WidgetWorker.scheduleNext(context)
      } else {
        WidgetWorker.cancel(context)
      }
    }
  }
}
