import ExpoModulesCore
import UIKit

private let shortcutEventName = "onShortcut"
private let shortcutNotification = Notification.Name("gdb.shortcut.received")
/// 이 앱이 만든 바로가기 타입 접두어. 다른 곳(예: 시스템·다른 라이브러리)의 항목은 무시한다.
private let shortcutTypePrefix = "done:"

/// 눌린 바로가기를 JS 가 가져갈 때까지 보관한다(프로세스 메모리 전용, 디스크 저장 없음).
/// SDK 58 의 scene 방식에서는 앱이 꺼진 상태의 바로가기가 `performActionFor` 로 JS 준비 전에 도착하므로,
/// 이벤트에만 의존하지 않고 이 저장소를 두고 JS 가 시작 때 한 번 가져간다(consume).
final class GdbShortcutPending {
    static let shared = GdbShortcutPending()
    private let lock = NSLock()
    private var params: [String: String]?

    @discardableResult
    func store(_ item: UIApplicationShortcutItem) -> Bool {
        guard item.type.hasPrefix(shortcutTypePrefix) else { return false }
        var out: [String: String] = [:]
        for (k, v) in item.userInfo ?? [:] {
            if let s = v as? String { out[k] = s }
        }
        lock.lock(); params = out; lock.unlock()
        return true
    }

    func take() -> [String: String]? {
        lock.lock(); defer { lock.unlock() }
        let p = params
        params = nil
        return p
    }

    func clear() {
        lock.lock(); params = nil; lock.unlock()
    }
}

public class GatjidolbomShortcutsAppDelegate: ExpoAppDelegateSubscriber {
    /// scene 이 아닌 구성(launchOptions)에서도 같은 저장소를 쓴다.
    public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        if let item = launchOptions?[.shortcutItem] as? UIApplicationShortcutItem {
            GdbShortcutPending.shared.store(item)
        }
        return true
    }

    /// Expo 의 scene delegate 가 cold start(connectionOptions.shortcutItem)와 실행 중(windowScene performActionFor) 모두 여기로 전달한다.
    public func application(_ application: UIApplication, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        if GdbShortcutPending.shared.store(shortcutItem) {
            NotificationCenter.default.post(name: shortcutNotification, object: nil)
        }
        completionHandler(true)
    }
}

public class GatjidolbomShortcutsModule: Module {
    public func definition() -> ModuleDefinition {
        Name("GatjidolbomShortcuts")

        Events(shortcutEventName)

        OnStartObserving {
            NotificationCenter.default.addObserver(self, selector: #selector(self.onReceived), name: shortcutNotification, object: nil)
        }
        OnStopObserving {
            NotificationCenter.default.removeObserver(self, name: shortcutNotification, object: nil)
        }

        AsyncFunction("setItems") { (items: [ShortcutRecord]) in
            UIApplication.shared.shortcutItems = items.prefix(2).map { it in
                var info: [String: NSSecureCoding] = [:]
                for (k, v) in it.params { info[k] = v as NSString }
                return UIApplicationShortcutItem(
                    type: it.id,
                    localizedTitle: it.title,
                    localizedSubtitle: it.subtitle,
                    icon: UIApplicationShortcutIcon(systemImageName: "checkmark.circle"),
                    userInfo: info
                )
            }
        }.runOnQueue(.main)

        AsyncFunction("clear") { () in
            GdbShortcutPending.shared.clear()
            UIApplication.shared.shortcutItems = []
        }.runOnQueue(.main)

        AsyncFunction("consumePending") { () -> [String: String]? in
            return GdbShortcutPending.shared.take()
        }
    }

    @objc func onReceived() {
        sendEvent(shortcutEventName, [:])
    }
}

struct ShortcutRecord: Record {
    @Field var id: String = ""
    @Field var title: String = ""
    @Field var subtitle: String? = nil
    @Field var params: [String: String] = [:]
}
