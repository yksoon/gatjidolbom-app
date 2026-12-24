import AppIntents
import SwiftUI
import WidgetKit

// MARK: - 화면 상태

enum CareState {
    case loggedOut                         // 스냅샷 없음(로그아웃·미설정)
    case openOnce                          // 7일 넘게 앱을 열지 않아 오늘 날짜가 없음
    case rest                              // 오늘 일정 0
    case allDone(total: Int)
    case justDone(kind: TransientState.Kind, title: String, time: String)
    case next(item: WidgetItem, late: Bool, then: [WidgetItem], done: Int, total: Int, note: Note?, saving: Bool)

    enum Note { case saveFailed, openToRefresh }
}

struct CareEntry: TimelineEntry {
    let date: Date
    let state: CareState
    let strings: Strings
    let meName: String
}

// MARK: - Provider

struct CareProvider: TimelineProvider {
    func placeholder(in context: Context) -> CareEntry { CareEntry.sample() }

    func getSnapshot(in context: Context, completion: @escaping (CareEntry) -> Void) {
        completion(context.isPreview ? CareEntry.sample() : Self.makeEntry(at: Date()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<CareEntry>) -> Void) {
        Task {
            let now = Date()
            await Self.refreshDoneFromServer(now: now)
            guard let snap = SharedStore.loadSnapshot() else {
                completion(Timeline(entries: [Self.makeEntry(at: now)], policy: .after(now.addingTimeInterval(45 * 60))))
                return
            }
            let zone = snap.zone
            var times: [Date] = [now]
            if let t = SharedStore.loadTransient(), t.kind == .done || t.kind == .already {
                let back = Date(timeIntervalSince1970: (t.atMs + 3000) / 1000)
                if back > now { times.append(back) }
            }
            // 오늘 각 일정의 시작·끝·끝+60분, 공간 시간대 자정
            let todayKey = Rules.dateKey(now, zone: zone)
            if let day = snap.days.first(where: { $0.date == todayKey }) {
                for i in day.items {
                    guard let start = Rules.date(onDayOf: now, hhmm: i.start, zone: zone) else { continue }
                    var end = start.addingTimeInterval(60)
                    if let e = i.end, let d = Rules.date(onDayOf: now, hhmm: e, zone: zone) { end = i.nextDay ? d.addingTimeInterval(86400) : d }
                    for c in [start, end, end.addingTimeInterval(Double(Rules.passedGraceMinutes) * 60)] where c > now { times.append(c) }
                }
            }
            let midnight = Rules.nextMidnight(after: now, zone: zone)
            times.append(midnight)
            let uniq = Array(Set(times.map { floor($0.timeIntervalSince1970) })).sorted().prefix(12).map { Date(timeIntervalSince1970: $0) }
            let entries = uniq.map { Self.makeEntry(at: $0) }
            // 갱신 정책: min(다음 자정+1분, 45분 뒤, 0~6시는 2시간 뒤)
            let hour = Rules.minuteOfDay(now, zone: zone) / 60
            let interval: TimeInterval = hour < 6 ? 2 * 3600 : 45 * 60
            let reload = min(midnight.addingTimeInterval(60), now.addingTimeInterval(interval))
            completion(Timeline(entries: entries, policy: .after(reload)))
        }
    }

    /// 갱신 때 widget_done_ids 호출(5초, 실패 시 기존 값). unauthorized 면 가족 정보·토큰을 지운다.
    static func refreshDoneFromServer(now: Date) async {
        guard let snap = SharedStore.loadSnapshot(), SharedStore.readToken() != nil else { return }
        let (r, date) = await WidgetAPI.doneIds()
        switch r.status {
        case .ok:
            let today = Rules.dateKey(now, zone: snap.zone)
            if date == today, let ids = r.doneIds {
                SharedStore.saveDone(DoneCache(date: today, atMs: now.timeIntervalSince1970 * 1000, doneIds: ids))
            }
        case .unauthorized:
            SharedStore.clearAll()
        default:
            break
        }
    }

    static func makeEntry(at date: Date) -> CareEntry {
        guard let snap = SharedStore.loadSnapshot() else {
            return CareEntry(date: date, state: .loggedOut, strings: Strings.resolve(nil), meName: "")
        }
        let s = Strings.resolve(snap.lang)
        let zone = snap.zone
        let today = Rules.dateKey(date, zone: zone)
        func entry(_ st: CareState) -> CareEntry { CareEntry(date: date, state: st, strings: s, meName: snap.meName) }
        guard let day = snap.days.first(where: { $0.date == today }) else { return entry(.openOnce) }

        let hidden = SharedStore.hiddenIds(date: today)
        let items = day.items.filter { !hidden.contains($0.id) }
        // 완료 목록은 더 최신인 쪽 전체(합집합 금지)
        var doneIds = Set(day.doneIds)
        if let c = SharedStore.loadDone(), c.date == today, c.atMs > snap.loadedAtMs { doneIds = Set(c.doneIds) }
        let nowMs = date.timeIntervalSince1970 * 1000
        let t = SharedStore.loadTransient()

        if let t = t, (t.kind == .done || t.kind == .already), nowMs >= t.atMs, nowMs - t.atMs < 3000 {
            let when = Date(timeIntervalSince1970: t.atMs / 1000)
            let f = DateFormatter(); f.timeZone = zone; f.dateFormat = "HH:mm"
            return entry(.justDone(kind: t.kind, title: t.title, time: f.string(from: when)))
        }
        if items.isEmpty { return entry(.rest) }
        let total = items.count
        let done = items.filter { doneIds.contains($0.id) }.count
        let pick = Rules.pick(items: items, doneIds: doneIds, nowMinute: Rules.minuteOfDay(date, zone: zone))
        guard let next = pick.next else { return entry(.allDone(total: total)) }
        var note: CareState.Note?
        var saving = false
        if let t = t {
            if t.kind == .saving, nowMs - t.atMs < CompleteCareIntent.savingTTLms { saving = true }
            if t.kind == .failed, nowMs - t.atMs < 60_000 { note = .saveFailed }
            if t.kind == .refresh, nowMs - t.atMs < 60_000 { note = .openToRefresh }
        }
        return entry(.next(item: next, late: pick.late, then: pick.then, done: done, total: total, note: note, saving: saving))
    }
}

extension CareEntry {
    /// 위젯 선택 화면 미리보기용 샘플(실제 가족 정보 아님)
    static func sample() -> CareEntry {
        let a = WidgetItem(id: "s1", emoji: "🍼", start: "17:30", end: nil, nextDay: false, title: "분유")
        let b = WidgetItem(id: "s2", emoji: "🛁", start: "19:00", end: nil, nextDay: false, title: "목욕")
        let c = WidgetItem(id: "s3", emoji: "🌙", start: "20:30", end: nil, nextDay: false, title: "재우기")
        return CareEntry(date: Date(), state: .next(item: a, late: false, then: [b, c], done: 2, total: 5, note: nil, saving: false), strings: Strings.resolve(nil), meName: "")
    }
}

// MARK: - Views

struct NextCareView: View {
    let entry: CareEntry
    let medium: Bool

    var body: some View {
        GeometryReader { geo in content(compact: geo.size.height < 150) }
            .widgetURL(URL(string: "gatjidolbom:///"))   // 버튼 바깥을 누르면 앱 열기
            .containerBackground(Theme.card, for: .widget)
    }

    @ViewBuilder
    private func content(compact: Bool) -> some View {
        Group {
            switch entry.state {
            case let .next(item, late, then, done, total, note, saving):
                if medium { MediumNext(entry: entry, item: item, late: late, then: then, done: done, total: total, note: note, saving: saving, compact: compact) }
                else { SmallNext(entry: entry, item: item, late: late, note: note, saving: saving, compact: compact) }
            case let .justDone(_, title, time):
                CenterMessage(icon: "checkmark.circle.fill", big: entry.strings.justDone, sub: entry.meName.isEmpty ? time : "\(entry.meName) · \(time)", extra: title)
            case let .allDone(total):
                CenterMessage(icon: "heart.fill", big: entry.strings.allDone, sub: entry.strings.progress(total, total), extra: nil)
            case .rest:
                CenterMessage(icon: "leaf.fill", big: entry.strings.restDay, sub: nil, extra: nil)
            case .loggedOut:
                CenterMessage(icon: "person.crop.circle", big: entry.strings.loginPlease, sub: entry.strings.tapToOpen, extra: nil)
            case .openOnce:
                CenterMessage(icon: "arrow.clockwise", big: entry.strings.openOnce, sub: entry.strings.tapToOpen, extra: nil)
            }
        }
        .padding(compact ? 12 : 14)
    }
}

private func timeText(_ i: WidgetItem) -> String { i.end.map { "\(i.start)~\($0)" } ?? i.start }

struct Chip: View {
    let text: String
    let late: Bool
    var body: some View {
        Text(text)
            .font(.system(size: 13, weight: .bold))
            .foregroundStyle(late ? Theme.text : Theme.accentText)
            .padding(.horizontal, 8).padding(.vertical, 2)
            .background(RoundedRectangle(cornerRadius: 9).fill(late ? Theme.sand : Theme.accentSoft))
            .lineLimit(1)
    }
}

struct DoneButton: View {
    let item: WidgetItem
    let strings: Strings
    let saving: Bool
    var compact: Bool = false
    @Environment(\.widgetRenderingMode) private var renderingMode
    var body: some View {
        let full = renderingMode == .fullColor
        Button(intent: CompleteCareIntent(itemId: item.id, title: item.title, time: item.start)) {
            HStack(spacing: 6) {
                Image(systemName: saving ? "ellipsis" : "checkmark").font(.system(size: 18, weight: .bold)).accessibilityHidden(true)
                Text(saving ? strings.saving : strings.done).font(.system(size: 15, weight: .bold)).lineLimit(1).minimumScaleFactor(0.8)
            }
            .frame(maxWidth: .infinity, minHeight: compact ? 40 : 44, maxHeight: compact ? 40 : 44)
            .foregroundStyle(full ? Theme.onPrimary : Color.primary)
            .background(
                RoundedRectangle(cornerRadius: 14)
                    .fill(full ? Theme.primary : Color.primary.opacity(0.22))
                    .widgetAccentable()
            )
            // 색조·투명 모드: 채움이 단색으로 바뀌어도 윤곽선으로 버튼 경계를 지킨다
            .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.primary.opacity(full ? 0 : 0.7), lineWidth: 1.5))
        }
        .buttonStyle(.plain)
        .disabled(saving)
        .accessibilityLabel(strings.doneLabel(item.title))
    }
}

struct SmallNext: View {
    let entry: CareEntry
    let item: WidgetItem
    let late: Bool
    let note: CareState.Note?
    let saving: Bool
    var compact: Bool = false
    var body: some View {
        VStack(alignment: .leading, spacing: compact ? 4 : 6) {
            VStack(alignment: .leading, spacing: compact ? 4 : 6) {
                Chip(text: late ? entry.strings.late : entry.strings.upNext, late: late)
                // 안내문이 있으면 시각 줄을 접어 버튼 높이를 지킨다(시각은 접근성 라벨에 남음)
                if note == nil {
                    HStack(spacing: 4) {
                        Text(item.emoji).accessibilityHidden(true)
                        Text(timeText(item)).foregroundStyle(Theme.textSoft)
                    }.font(.system(size: 14, weight: .semibold)).lineLimit(1)
                }
                Text(item.title).font(.system(size: 18, weight: .bold)).foregroundStyle(Theme.text).lineLimit(1).privacySensitive()
                if let n = note {
                    Text(n == .saveFailed ? entry.strings.saveFailed : entry.strings.openToRefresh)
                        .font(.system(size: 11, weight: .semibold)).foregroundStyle(Theme.textSoft).lineLimit(2).minimumScaleFactor(0.8)
                }
            }
            .accessibilityElement(children: .combine)
            .accessibilityLabel("\(late ? entry.strings.late : entry.strings.upNext), \(timeText(item)), \(item.title)" + (note.map { ", " + ($0 == .saveFailed ? entry.strings.saveFailed : entry.strings.openToRefresh) } ?? ""))
            Spacer(minLength: 0)
            DoneButton(item: item, strings: entry.strings, saving: saving, compact: compact)
                .layoutPriority(1)
        }
    }
}

struct MediumNext: View {
    let entry: CareEntry
    let item: WidgetItem
    let late: Bool
    let then: [WidgetItem]
    let done: Int
    let total: Int
    let note: CareState.Note?
    let saving: Bool
    var compact: Bool = false
    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            SmallNext(entry: entry, item: item, late: late, note: note, saving: saving, compact: compact).frame(width: 144)
            Rectangle().fill(Theme.border).frame(width: 1)
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text(entry.strings.then).font(.system(size: 13, weight: .semibold)).foregroundStyle(Theme.textSoft)
                    Spacer(minLength: 0)
                    Text(entry.strings.progress(done, total)).font(.system(size: 13, weight: .semibold)).foregroundStyle(Theme.textSoft)
                }.lineLimit(1).accessibilityElement(children: .combine)
                ForEach(then) { i in
                    HStack(spacing: 8) {
                        Text(i.start).font(.system(size: 13, weight: .semibold)).foregroundStyle(Theme.textSoft).frame(width: 38, alignment: .leading)
                        Text(i.emoji).accessibilityHidden(true)
                        Text(i.title).font(.system(size: 14, weight: .semibold)).foregroundStyle(Theme.text).lineLimit(1).privacySensitive()
                    }
                    .accessibilityElement(children: .combine)
                    .accessibilityLabel("\(entry.strings.then), \(i.start), \(i.title)")
                }
                Spacer(minLength: 0)
            }.frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

struct CenterMessage: View {
    let icon: String
    let big: String
    let sub: String?
    let extra: String?
    var body: some View {
        VStack(spacing: 4) {
            Image(systemName: icon).font(.system(size: 32)).foregroundStyle(Theme.primary).accessibilityHidden(true)
            Text(big).font(.system(size: 16, weight: .bold)).foregroundStyle(Theme.text).multilineTextAlignment(.center).lineLimit(3).minimumScaleFactor(0.7)
            if let s = sub { Text(s).font(.system(size: 13, weight: .regular)).foregroundStyle(Theme.textSoft).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.8) }
            if let e = extra { Text(e).font(.system(size: 13, weight: .semibold)).foregroundStyle(Theme.text).lineLimit(1).privacySensitive() }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Widgets

struct NextCareSmallWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GatjidolbomNextCareSmall", provider: CareProvider()) { entry in
            NextCareView(entry: entry, medium: false)
        }
        .configurationDisplayName(Strings.resolve(nil).nextName)
        .description(Strings.resolve(nil).nextDesc)
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

struct NextCareMediumWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GatjidolbomNextCareMedium", provider: CareProvider()) { entry in
            NextCareView(entry: entry, medium: true)
        }
        .configurationDisplayName(Strings.resolve(nil).mediumName)
        .description(Strings.resolve(nil).mediumDesc)
        .supportedFamilies([.systemMedium])
        .contentMarginsDisabled()
    }
}
