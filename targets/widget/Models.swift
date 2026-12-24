import Foundation

// 앱(src/domain/widgetSnapshot.ts)이 미리 펼친 스냅샷 v2. 위젯은 반복 규칙을 계산하지 않는다.
struct WidgetItem: Codable, Identifiable, Equatable {
    let id: String
    let emoji: String
    let start: String      // "HH:mm"
    let end: String?       // "HH:mm" | nil(정시)
    let nextDay: Bool
    let title: String
}

struct WidgetDay: Codable {
    let date: String       // "yyyy-MM-dd" (공간 시간대)
    let items: [WidgetItem]
    let doneIds: [String]
}

struct WidgetSnapshot: Codable {
    static let supportedVersion = 2
    let version: Int
    let loadedAt: String   // ISO8601
    let timeZone: String
    let lang: String
    let meName: String
    let days: [WidgetDay]

    var zone: TimeZone { TimeZone(identifier: timeZone) ?? TimeZone(identifier: "Asia/Seoul")! }
    var loadedAtMs: Double {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = f.date(from: loadedAt) { return d.timeIntervalSince1970 * 1000 }
        return ISO8601DateFormatter().date(from: loadedAt).map { $0.timeIntervalSince1970 * 1000 } ?? 0
    }
}

/// 서버에서 받은(또는 위젯이 완료시킨) 오늘 완료 목록. 앱 스냅샷보다 더 최신인 쪽 전체를 쓴다(합집합 금지).
struct DoneCache: Codable {
    let date: String
    let atMs: Double
    let doneIds: [String]
}

/// 연속 탭·결과 표시용 일시 상태.
struct TransientState: Codable {
    enum Kind: String, Codable { case saving, done, already, failed, refresh }
    let kind: Kind
    let itemId: String
    let title: String
    let time: String
    let atMs: Double
}

// MARK: - 시간·선정 규칙 (src/domain/widgetSnapshot.ts 의 pickWidgetNext 와 같아야 한다. 공용 벡터: src/__fixtures__/widgetPickVectors.json)

enum Rules {
    /// 끝난 지 이 시간(분) 이내의 미완료 일정은 위젯에서 아직 완료할 수 있다.
    static let passedGraceMinutes = 60
    static let thenMax = 3

    static func minutes(_ hhmm: String) -> Int {
        let p = hhmm.split(separator: ":")
        guard p.count >= 2, let h = Int(p[0]), let m = Int(p[1]) else { return 0 }
        return h * 60 + m
    }

    /// 끝나는 분(배타). 정시 일정은 시작 1분 뒤.
    static func endMinute(_ i: WidgetItem) -> Int {
        guard let e = i.end else { return minutes(i.start) + 1 }
        return minutes(e) + (i.nextDay ? 1440 : 0)
    }

    struct Pick {
        let next: WidgetItem?
        let late: Bool
        let then: [WidgetItem]
    }

    static func pick(items: [WidgetItem], doneIds: Set<String>, nowMinute: Int, grace: Int = passedGraceMinutes) -> Pick {
        let pending = items.filter { !doneIds.contains($0.id) }
        let upcoming = pending.filter { endMinute($0) > nowMinute }
        let passed = pending.filter { endMinute($0) <= nowMinute }
        let recent = passed.filter { nowMinute < endMinute($0) + grace }
        var next: WidgetItem?
        var late = false
        if let r = recent.first { next = r; late = true }
        else if let u = upcoming.first { next = u }
        else if let p = passed.last { next = p; late = true }
        let then = upcoming.filter { $0.id != next?.id }
        return Pick(next: next, late: late, then: Array(then.prefix(thenMax)))
    }

    static func dateKey(_ date: Date, zone: TimeZone) -> String {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = zone
        let c = cal.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    static func minuteOfDay(_ date: Date, zone: TimeZone) -> Int {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = zone
        let c = cal.dateComponents([.hour, .minute], from: date)
        return (c.hour ?? 0) * 60 + (c.minute ?? 0)
    }

    /// 공간 시간대의 다음 자정.
    static func nextMidnight(after date: Date, zone: TimeZone) -> Date {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = zone
        return cal.nextDate(after: date, matching: DateComponents(hour: 0, minute: 0), matchingPolicy: .nextTime) ?? date.addingTimeInterval(3600)
    }

    /// 오늘(date 가 속한 날) 'HH:mm' 의 절대 시각.
    static func date(onDayOf ref: Date, hhmm: String, zone: TimeZone) -> Date? {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = zone
        let m = minutes(hhmm)
        return cal.date(bySettingHour: (m / 60) % 24, minute: m % 60, second: 0, of: ref)
    }
}
