package com.yksoon.gatjidolbom.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.LocalSize
import androidx.glance.action.Action
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionParametersOf
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.appWidgetBackground
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.updateAll
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.width
import androidx.glance.semantics.contentDescription
import androidx.glance.semantics.semantics
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextAlign
import androidx.glance.text.TextStyle
import androidx.glance.color.ColorProvider
import androidx.glance.unit.ColorProvider
import kotlinx.coroutines.delay

/** 위젯 색. src/theme/palettes.ts 값 그대로(widget-colors.json, widgetColors.test.ts 로 일치 검증). 기기 라이트/다크를 따른다. 빨강·경고색 금지. */
internal object Palette {
  private fun c(light: Long, dark: Long) = ColorProvider(day = Color(0xFF000000 or light), night = Color(0xFF000000 or dark))
  val card = c(0xFFFFFF, 0x2A231D)
  val border = c(0xEADFCE, 0x4B3F33)
  val text = c(0x3A3630, 0xF5ECE0)
  val textSoft = c(0x746D61, 0xCDBFAE)
  val primary = c(0x3D6B58, 0x93C9A8)
  val onPrimary = c(0xFFFFFF, 0x14231A)
  val accentSoft = c(0xFFF0D0, 0x3A2D1A)
  val accentText = c(0x855608, 0xF0C987)
  val sand = c(0xF1E8D8, 0x3A3128)
}

private fun ts(size: Int, weight: FontWeight, color: ColorProvider, align: TextAlign? = null) =
  TextStyle(color = color, fontSize = size.sp, fontWeight = weight, textAlign = align)

val ItemIdKey = ActionParameters.Key<String>("itemId")
val TitleKey = ActionParameters.Key<String>("title")

/** 모든 같이돌봄 위젯 다시 그리기 */
suspend fun updateAllWidgets(context: Context) {
  NextCareSmallWidget().updateAll(context)
  NextCareMediumWidget().updateAll(context)
}

/** 홈 화면에 같이돌봄 위젯이 하나라도 있는가(없으면 WorkManager 를 돌리지 않는다) */
suspend fun hasAnyWidget(context: Context): Boolean {
  val m = androidx.glance.appwidget.GlanceAppWidgetManager(context)
  return m.getGlanceIds(NextCareSmallWidget::class.java).isNotEmpty() || m.getGlanceIds(NextCareMediumWidget::class.java).isNotEmpty()
}

/** 버튼 바깥을 누르면 앱 열기 (gatjidolbom:///) */
fun openAppAction(context: Context): Action =
  actionStartActivity(
    Intent(Intent.ACTION_VIEW, Uri.parse("gatjidolbom:///")).setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
  )

/**
 * 완료 버튼 — 앱을 열지 않고 서버에 완료를 기록한다. 연속 탭 무시 → 저장 중 표시 → RPC(5초, 재시도 없음) → 결과.
 * 실패하면 완료로 표시하지 않는다. 전체가 ActionCallback 제한(약 10초) 안에 끝난다(완료 화면은 2초).
 */
class CompleteCareAction : ActionCallback {
  override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
    val itemId = parameters[ItemIdKey] ?: return
    val title = parameters[TitleKey] ?: ""
    val now = System.currentTimeMillis()
    val cur = WidgetStore.transient(context)
    if (cur != null && cur.kind == TransientKind.SAVING && now - cur.atMs < CareStateBuilder.SAVING_TTL_MS) return
    val snap = WidgetStore.snapshot(context) ?: return
    val today = Rules.dateKey(now, snap.zone)
    WidgetStore.saveTransient(context, Transient(TransientKind.SAVING, itemId, title, now))
    updateAllWidgets(context)

    val r = WidgetApi.complete(context, itemId, today)
    val end = System.currentTimeMillis()
    var showDone = false
    when (r.status) {
      CompleteStatus.OK, CompleteStatus.ALREADY -> {
        r.doneIds?.let { WidgetStore.saveDone(context, DoneCache(today, end, it)) }
        WidgetStore.markCompletion(context, end)
        WidgetStore.saveTransient(context, Transient(if (r.status == CompleteStatus.OK) TransientKind.DONE else TransientKind.ALREADY, itemId, title, end))
        showDone = true
      }
      CompleteStatus.GONE, CompleteStatus.STALE -> {
        WidgetStore.hide(context, itemId, today)
        WidgetStore.saveTransient(context, Transient(TransientKind.REFRESH, itemId, title, end))
      }
      CompleteStatus.UNAUTHORIZED -> WidgetStore.clearAll(context)
      CompleteStatus.FAILED -> WidgetStore.saveTransient(context, Transient(TransientKind.FAILED, itemId, title, end))
    }
    updateAllWidgets(context)
    if (showDone) {
      delay(CareStateBuilder.DONE_SHOW_MS)
      updateAllWidgets(context)
    }
    WidgetWorker.scheduleNext(context)
  }
}

// ---------------------------------------------------------------- Widgets

class NextCareSmallWidget : GlanceAppWidget() {
  override val sizeMode = SizeMode.Exact
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    val model = CareStateBuilder.build(context, System.currentTimeMillis())
    provideContent { CareRoot(context, model, medium = false) }
  }
}

class NextCareMediumWidget : GlanceAppWidget() {
  override val sizeMode = SizeMode.Exact
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    val model = CareStateBuilder.build(context, System.currentTimeMillis())
    provideContent { CareRoot(context, model, medium = true) }
  }
}

class NextCareSmallReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget = NextCareSmallWidget()
  override fun onEnabled(context: Context) { super.onEnabled(context); WidgetWorker.enable(context) }
  override fun onDisabled(context: Context) { super.onDisabled(context); WidgetWorker.cancelIfNoWidget(context) }
}

class NextCareMediumReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget = NextCareMediumWidget()
  override fun onEnabled(context: Context) { super.onEnabled(context); WidgetWorker.enable(context) }
  override fun onDisabled(context: Context) { super.onDisabled(context); WidgetWorker.cancelIfNoWidget(context) }
}

// ---------------------------------------------------------------- Content

private fun timeText(i: WItem) = if (i.end != null) "${i.start}~${i.end}" else i.start

@Composable
private fun CareRoot(context: Context, model: CareModel, medium: Boolean) {
  val s = model.strings
  // 높이 150dp 미만 기기: 여백 12·간격 4·버튼 40
  val compact = LocalSize.current.height < 150.dp
  Box(
    modifier = GlanceModifier.fillMaxSize().appWidgetBackground().background(Palette.card).cornerRadius(24.dp)
      .padding(if (compact) 12.dp else 14.dp).clickable(openAppAction(context)),
  ) {
    when (val st = model.state) {
      is CareState.Next -> if (medium) MediumNext(s, st, compact) else SmallNext(s, st, compact)
      is CareState.JustDone -> Center("✓", s.justDone, if (model.meName.isEmpty()) st.time else "${model.meName} · ${st.time}", st.title)
      is CareState.AllDone -> Center("♥", s.allDone, s.progress(st.total, st.total), null)
      is CareState.Rest -> Center("🌿", s.restDay, null, null)
      is CareState.LoggedOut -> Center("👤", s.loginPlease, s.tapToOpen, null)
      is CareState.OpenOnce -> Center("↻", s.openOnce, s.tapToOpen, null)
    }
  }
}

@Composable
private fun Chip(text: String, late: Boolean) {
  Box(modifier = GlanceModifier.background(if (late) Palette.sand else Palette.accentSoft).cornerRadius(9.dp).padding(horizontal = 8.dp, vertical = 2.dp)) {
    Text(text, style = ts(13, FontWeight.Bold, if (late) Palette.text else Palette.accentText), maxLines = 1)
  }
}

@Composable
private fun DoneButton(s: WStrings, item: WItem, saving: Boolean, compact: Boolean) {
  val mod = GlanceModifier.fillMaxWidth().height(if (compact) 40.dp else 48.dp).background(Palette.primary).cornerRadius(14.dp)
    .semantics { contentDescription = s.doneLabel(item.title) }
    .let { if (saving) it else it.clickable(actionRunCallback<CompleteCareAction>(actionParametersOf(ItemIdKey to item.id, TitleKey to item.title))) }
  Box(modifier = mod, contentAlignment = Alignment.Center) {
    Text(if (saving) s.saving else "✓  ${s.done}", style = ts(15, FontWeight.Bold, Palette.onPrimary), maxLines = 1)
  }
}

@Composable
private fun SmallNext(s: WStrings, st: CareState.Next, compact: Boolean, modifier: GlanceModifier = GlanceModifier.fillMaxSize()) {
  Column(modifier = modifier) {
    val noteText = st.note?.let { if (it == CareState.Note.SAVE_FAILED) s.saveFailed else s.openToRefresh }
    val gap = if (compact) 4.dp else 6.dp
    Column(modifier = GlanceModifier.semantics { contentDescription = "${if (st.late) s.late else s.upNext}, ${timeText(st.item)}, ${st.item.title}" + (if (noteText != null) ", $noteText" else "") }) {
      Chip(if (st.late) s.late else s.upNext, st.late)
      Spacer(GlanceModifier.height(gap))
      // 안내문이 있으면 시각 줄을 접어 버튼 높이를 지킨다(시각은 접근성 라벨에 남음)
      if (noteText == null) {
        Text("${st.item.emoji} ${timeText(st.item)}", style = ts(14, FontWeight.Medium, Palette.textSoft), maxLines = 1)
        Spacer(GlanceModifier.height(2.dp))
      }
      Text(st.item.title, style = ts(18, FontWeight.Bold, Palette.text), maxLines = 1)
      if (noteText != null) {
        Spacer(GlanceModifier.height(2.dp))
        Text(noteText, style = ts(11, FontWeight.Medium, Palette.textSoft), maxLines = 2)
      }
    }
    Spacer(GlanceModifier.defaultWeight())
    DoneButton(s, st.item, st.saving, compact)
  }
}

@Composable
private fun MediumNext(s: WStrings, st: CareState.Next, compact: Boolean) {
  Row(modifier = GlanceModifier.fillMaxSize()) {
    SmallNext(s, st, compact, GlanceModifier.width(144.dp).fillMaxSize())
    Spacer(GlanceModifier.width(14.dp))
    Box(modifier = GlanceModifier.width(1.dp).fillMaxSize().background(Palette.border)) {}
    Spacer(GlanceModifier.width(14.dp))
    Column(modifier = GlanceModifier.defaultWeight().fillMaxSize()) {
      Row(modifier = GlanceModifier.fillMaxWidth()) {
        Text(s.then, style = ts(13, FontWeight.Medium, Palette.textSoft), maxLines = 1, modifier = GlanceModifier.defaultWeight())
        Text(s.progress(st.done, st.total), style = ts(13, FontWeight.Medium, Palette.textSoft), maxLines = 1)
      }
      st.then.forEach { i ->
        Spacer(GlanceModifier.height(10.dp))
        Row(
          verticalAlignment = Alignment.CenterVertically,
          modifier = GlanceModifier.fillMaxWidth().semantics { contentDescription = "${s.then}, ${i.start}, ${i.title}" },
        ) {
          Text(i.start, style = ts(13, FontWeight.Medium, Palette.textSoft), modifier = GlanceModifier.width(38.dp), maxLines = 1)
          Text("${i.emoji} ${i.title}", style = ts(14, FontWeight.Medium, Palette.text), maxLines = 1)
        }
      }
    }
  }
}

@Composable
private fun Center(icon: String, big: String, sub: String?, extra: String?) {
  val desc = listOfNotNull(big, sub, extra).joinToString(", ")
  Column(
    modifier = GlanceModifier.fillMaxSize().semantics { contentDescription = desc },
    verticalAlignment = Alignment.CenterVertically,
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    Text(icon, style = ts(32, FontWeight.Bold, Palette.primary, TextAlign.Center))
    Text(big, style = ts(16, FontWeight.Bold, Palette.text, TextAlign.Center), maxLines = 2)
    if (sub != null) Text(sub, style = ts(13, FontWeight.Normal, Palette.textSoft, TextAlign.Center), maxLines = 1)
    if (extra != null) Text(extra, style = ts(13, FontWeight.Medium, Palette.text, TextAlign.Center), maxLines = 1)
  }
}
