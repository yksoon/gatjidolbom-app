import AppIntents
import WidgetKit

/// 위젯 '완료' 버튼 — 앱을 열지 않고 서버에 완료를 기록한다(iOS 17+ Button(intent:)).
/// 연속 탭 무시 → 저장 중 표시 → RPC(5초, 재시도 없음) → 결과 표시. 실패하면 완료로 표시하지 않는다.
struct CompleteCareIntent: AppIntent {
    static let title: LocalizedStringResource = "돌봄 완료"
    static let description = IntentDescription("다음 돌봄을 완료로 기록합니다.")
    static let isDiscoverable: Bool = false
    static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

    @Parameter(title: "일정 ID") var itemId: String
    @Parameter(title: "제목") var title: String
    @Parameter(title: "시각") var time: String

    init() {}
    init(itemId: String, title: String, time: String) {
        self.itemId = itemId
        self.title = title
        self.time = time
    }

    /// 저장 중 표시는 15초가 지나면 무효.
    static let savingTTLms: Double = 15_000

    func perform() async throws -> some IntentResult {
        let nowMs = Date().timeIntervalSince1970 * 1000
        if let t = SharedStore.loadTransient(), t.kind == .saving, nowMs - t.atMs < Self.savingTTLms { return .result() }
        guard let snap = SharedStore.loadSnapshot() else { return .result() }
        let today = Rules.dateKey(Date(), zone: snap.zone)
        SharedStore.saveTransient(TransientState(kind: .saving, itemId: itemId, title: title, time: time, atMs: nowMs))
        WidgetCenter.shared.reloadAllTimelines()

        let r = await WidgetAPI.complete(itemId: itemId, date: today)
        let endMs = Date().timeIntervalSince1970 * 1000
        switch r.status {
        case .ok, .already:
            if let ids = r.doneIds { SharedStore.saveDone(DoneCache(date: today, atMs: endMs, doneIds: ids)) }
            SharedStore.markCompletion(atMs: endMs)
            SharedStore.saveTransient(TransientState(kind: r.status == .ok ? .done : .already, itemId: itemId, title: title, time: time, atMs: endMs))
        case .gone, .stale:
            SharedStore.hide(id: itemId, date: today)
            SharedStore.saveTransient(TransientState(kind: .refresh, itemId: itemId, title: title, time: time, atMs: endMs))
        case .unauthorized:
            SharedStore.clearAll()
        case .failed:
            SharedStore.saveTransient(TransientState(kind: .failed, itemId: itemId, title: title, time: time, atMs: endMs))
        }
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}
