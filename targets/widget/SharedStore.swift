import Foundation
import Security

/// 앱(modules/gatjidolbom-widget/ios/GatjidolbomWidgetModule.swift)과 공유하는 저장소.
/// 키·형식은 앱 모듈과 같아야 한다. 토큰은 Keychain(접근 그룹 = App Group, AfterFirstUnlockThisDeviceOnly), 나머지는 App Group UserDefaults.
/// 토큰·세션 값은 로그에 남기지 않는다.
enum SharedStore {
    static let appGroup = "group.com.yksoon.gatjidolbom"
    static let snapshotKey = "gdb.widget.snapshot.v2"
    static let doneKey = "gdb.widget.done.v1"
    static let hiddenKey = "gdb.widget.hidden.v1"
    static let transientKey = "gdb.widget.transient.v1"
    static let configKey = "gdb.widget.config.v1"
    static let completionKey = "gdb.widget.lastCompletionAt"
    static let legacyKey = "group.com.yksoon.gatjidolbom.widget_state_v1"
    static let keychainService = "gdb.widget"
    static let keychainAccount = "token"

    private static var defaults: UserDefaults? { UserDefaults(suiteName: appGroup) }

    static func loadSnapshot() -> WidgetSnapshot? {
        guard let json = defaults?.string(forKey: snapshotKey), let data = json.data(using: .utf8),
              let s = try? JSONDecoder().decode(WidgetSnapshot.self, from: data), s.version == WidgetSnapshot.supportedVersion
        else { return nil }
        return s
    }

    static func loadDone() -> DoneCache? { decode(doneKey) }
    static func saveDone(_ c: DoneCache) { encode(c, doneKey) }
    static func loadTransient() -> TransientState? { decode(transientKey) }
    static func saveTransient(_ t: TransientState?) { if let t = t { encode(t, transientKey) } else { defaults?.removeObject(forKey: transientKey) } }

    /// 오늘 위젯에서 뺀 항목(삭제·쉬는 일정 등 gone/stale 응답)
    static func hiddenIds(date: String) -> Set<String> {
        guard let raw = defaults?.dictionary(forKey: hiddenKey), raw["date"] as? String == date, let ids = raw["ids"] as? [String] else { return [] }
        return Set(ids)
    }
    static func hide(id: String, date: String) {
        var ids = hiddenIds(date: date)
        ids.insert(id)
        defaults?.set(["date": date, "ids": Array(ids)], forKey: hiddenKey)
    }

    static func config() -> (url: String, key: String)? {
        guard let d = defaults?.dictionary(forKey: configKey), let u = d["url"] as? String, let k = d["key"] as? String, !u.isEmpty, !k.isEmpty else { return nil }
        return (u, k)
    }
    static func markCompletion(atMs: Double) { defaults?.set(atMs, forKey: completionKey) }

    private static func decode<T: Decodable>(_ key: String) -> T? {
        guard let s = defaults?.string(forKey: key), let d = s.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(T.self, from: d)
    }
    private static func encode<T: Encodable>(_ v: T, _ key: String) {
        guard let d = try? JSONEncoder().encode(v) else { return }
        defaults?.set(String(decoding: d, as: UTF8.self), forKey: key)
    }

    // MARK: Keychain
    private static func query() -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: keychainService,
         kSecAttrAccount as String: keychainAccount, kSecAttrAccessGroup as String: appGroup]
    }
    static func readToken() -> String? {
        var q = query()
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }
    static func clearToken() { SecItemDelete(query() as CFDictionary) }

    /// 로그아웃·위조 응답(unauthorized): 가족 정보와 토큰을 모두 지운다.
    static func clearAll() {
        for k in [snapshotKey, doneKey, hiddenKey, transientKey, completionKey, legacyKey] { defaults?.removeObject(forKey: k) }
        clearToken()
    }
}
