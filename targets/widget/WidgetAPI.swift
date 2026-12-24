import Foundation

enum CompleteStatus: String { case ok, already, gone, stale, unauthorized, failed }

struct CompleteResult {
    let status: CompleteStatus
    let doneIds: [String]?
}

/// 위젯 전용 RPC. anon 키 + 토큰만 쓴다(앱 로그인 세션은 위젯과 공유하지 않는다). 타임아웃 5초, 자동 재시도 없음.
enum WidgetAPI {
    static let timeoutSeconds: TimeInterval = 5

    private static func call(_ fn: String, body: [String: Any]) async -> [String: Any]? {
        guard let cfg = SharedStore.config(), let url = URL(string: cfg.url + "/rest/v1/rpc/" + fn) else { return nil }
        var req = URLRequest(url: url, timeoutInterval: timeoutSeconds)
        req.httpMethod = "POST"
        req.setValue(cfg.key, forHTTPHeaderField: "apikey")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: body)
        guard let (data, resp) = try? await URLSession.shared.data(for: req),
              let http = resp as? HTTPURLResponse, http.statusCode == 200 else { return nil }
        return try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    }

    private static func parse(_ o: [String: Any]?) -> CompleteResult {
        guard let o = o, let s = o["status"] as? String, let st = CompleteStatus(rawValue: s) else { return CompleteResult(status: .failed, doneIds: nil) }
        return CompleteResult(status: st, doneIds: o["done_ids"] as? [String])
    }

    static func doneIds() async -> (CompleteResult, date: String?) {
        guard let token = SharedStore.readToken() else { return (CompleteResult(status: .unauthorized, doneIds: nil), nil) }
        let o = await call("widget_done_ids", body: ["p_token": token])
        return (parse(o), o?["date"] as? String)
    }

    static func complete(itemId: String, date: String) async -> CompleteResult {
        guard let token = SharedStore.readToken() else { return CompleteResult(status: .unauthorized, doneIds: nil) }
        return parse(await call("widget_complete", body: ["p_token": token, "p_item_id": itemId, "p_date": date]))
    }
}
