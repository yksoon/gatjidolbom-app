package com.yksoon.gatjidolbom.widget

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

/**
 * 위젯 갱신: 30분 주기(네트워크 필요, 서버 완료 목록 반영) + 다음 시각 경계·자정 1회 예약(네트워크 불필요, 화면만 다시 계산).
 * 정확한 알람 권한은 쓰지 않으므로 몇 분 늦을 수 있다. 위젯이 하나도 없으면 모두 취소한다.
 */
class WidgetWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
  override suspend fun doWork(): Result {
    val c = applicationContext
    if (!hasAnyWidget(c)) { cancel(c); return Result.success() }
    if (inputData.getBoolean(KEY_REFRESH, false)) refreshDone(c)
    updateAllWidgets(c)
    scheduleNext(c)
    return Result.success()
  }

  companion object {
    private const val PERIODIC = "gdb-widget-periodic"
    private const val BOUNDARY = "gdb-widget-boundary"
    private const val KEY_REFRESH = "refresh"

    /** 서버의 오늘 완료 목록을 반영(5초, 실패 시 기존 값). unauthorized 면 가족 정보·토큰을 지운다. */
    fun refreshDone(c: Context) {
      val snap = WidgetStore.snapshot(c) ?: return
      if (WidgetStore.readToken(c) == null) return
      val r = WidgetApi.doneIds(c)
      when (r.status) {
        CompleteStatus.OK -> {
          val now = System.currentTimeMillis()
          val today = Rules.dateKey(now, snap.zone)
          if (r.date == today && r.doneIds != null) WidgetStore.saveDone(c, DoneCache(today, now, r.doneIds))
        }
        CompleteStatus.UNAUTHORIZED -> WidgetStore.clearAll(c)
        else -> {}
      }
    }

    fun enable(c: Context) {
      WorkManager.getInstance(c).enqueueUniquePeriodicWork(
        PERIODIC,
        ExistingPeriodicWorkPolicy.KEEP,
        PeriodicWorkRequestBuilder<WidgetWorker>(30, TimeUnit.MINUTES)
          .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
          .setInputData(androidx.work.workDataOf(KEY_REFRESH to true))
          .build(),
      )
      scheduleNext(c)
    }

    /** 다음 일정 경계·자정(공간 시간대) 직후에 화면만 다시 계산한다. */
    fun scheduleNext(c: Context) {
      val now = System.currentTimeMillis()
      val at = CareStateBuilder.nextBoundary(c, now) ?: (now + TimeUnit.MINUTES.toMillis(45))
      WorkManager.getInstance(c).enqueueUniqueWork(
        BOUNDARY,
        ExistingWorkPolicy.REPLACE,
        OneTimeWorkRequestBuilder<WidgetWorker>().setInitialDelay((at - now).coerceAtLeast(1000L), TimeUnit.MILLISECONDS).build(),
      )
    }

    fun cancel(c: Context) {
      WorkManager.getInstance(c).cancelUniqueWork(PERIODIC)
      WorkManager.getInstance(c).cancelUniqueWork(BOUNDARY)
    }

    fun cancelIfNoWidget(c: Context) {
      // onDisabled 는 마지막 위젯이 제거됐을 때만 호출되므로 바로 취소한다.
      cancel(c)
    }
  }
}
