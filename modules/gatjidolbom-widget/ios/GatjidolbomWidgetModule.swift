import CryptoKit
import ExpoModulesCore
import Security
import WidgetKit

/// 앱 → 위젯 브리지 (iOS). 위젯 확장과 같은 App Group 의 UserDefaults·Keychain 으로 데이터를 주고받는다.
/// 키·형식은 targets/widget/SharedStore.swift 와 같아야 한다. 토큰 원문은 JS 로 돌려주지 않고 로그에도 남기지 않는다.
public class GatjidolbomWidgetModule: Module {
    private static let appGroup = "group.com.yksoon.gatjidolbom"
    private static let snapshotKey = "gdb.widget.snapshot.v2"
    private static let doneKey = "gdb.widget.done.v1"
    private static let hiddenKey = "gdb.widget.hidden.v1"
    private static let transientKey = "gdb.widget.transient.v1"
    private static let configKey = "gdb.widget.config.v1"
    private static let completionKey = "gdb.widget.lastCompletionAt"
    private static let registeredKey = "gdb.widget.tokenRegisteredAt"
    private static let legacyKey = "group.com.yksoon.gatjidolbom.widget_state_v1"
    private static let service = "gdb.widget"
    private static let account = "token"

    private var defaults: UserDefaults? { UserDefaults(suiteName: Self.appGroup) }

    private func keychainQuery() -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: Self.service,
         kSecAttrAccount as String: Self.account, kSecAttrAccessGroup as String: Self.appGroup]
    }
    private func readToken() -> String? {
        var q = keychainQuery()
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }
    private func writeToken(_ token: String) {
        SecItemDelete(keychainQuery() as CFDictionary)
        var q = keychainQuery()
        q[kSecValueData as String] = Data(token.utf8)
        q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(q as CFDictionary, nil)
    }

    public func definition() -> ModuleDefinition {
        Name("GatjidolbomWidget")

        AsyncFunction("configure") { (url: String, key: String) in
            self.defaults?.set(["url": url, "key": key], forKey: Self.configKey)
        }

        AsyncFunction("saveSnapshot") { (json: String) in
            self.defaults?.set(json, forKey: Self.snapshotKey)
            self.defaults?.removeObject(forKey: Self.legacyKey)
        }

        AsyncFunction("storeToken") { (token: String) in
            self.writeToken(token)
            self.defaults?.removeObject(forKey: Self.registeredKey)
        }

        AsyncFunction("getTokenInfo") { () -> [String: Any]? in
            guard let token = self.readToken() else { return nil }
            let hash = SHA256.hash(data: Data(token.utf8)).map { String(format: "%02x", $0) }.joined()
            var info: [String: Any] = ["hash": hash]
            if let at = self.defaults?.object(forKey: Self.registeredKey) as? Double { info["registeredAt"] = at }
            return info
        }

        AsyncFunction("markTokenRegistered") { (atMs: Double) in
            self.defaults?.set(atMs, forKey: Self.registeredKey)
        }

        AsyncFunction("lastCompletionAt") { () -> Double? in
            self.defaults?.object(forKey: Self.completionKey) as? Double
        }

        AsyncFunction("clearAll") {
            for k in [Self.snapshotKey, Self.doneKey, Self.hiddenKey, Self.transientKey, Self.completionKey, Self.registeredKey, Self.legacyKey] {
                self.defaults?.removeObject(forKey: k)
            }
            SecItemDelete(self.keychainQuery() as CFDictionary)
            WidgetCenter.shared.reloadAllTimelines()
        }

        AsyncFunction("reload") {
            WidgetCenter.shared.reloadAllTimelines()
        }
    }
}
