// The Home Screen and Lock Screen widget. A tap opens the app.
import SwiftUI
import WidgetKit

struct Moment: TimelineEntry { let date: Date; var v: Numbers?; var old: String?; var note: String? }

struct Feed: TimelineProvider {
    static let sample = Numbers(day: "", at: Date(), goal: 2200, food: 1350, got: [78, 150, 41], want: [120, 277, 68], water: 5, cups: 8, steps: 6240)
    func placeholder(in context: Context) -> Moment { Moment(date: Date(), v: Self.sample) }
    func getSnapshot(in context: Context, completion: @escaping (Moment) -> Void) {
        if context.isPreview { return completion(placeholder(in: context)) }
        Task { completion(await now()) }
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Moment>) -> Void) {
        Task {
            let entry = await now(), midnight = Calendar.current.startOfDay(for: Date()).addingTimeInterval(86400 + 60)
            completion(Timeline(entries: [entry], policy: .after(min(Date().addingTimeInterval(15 * 60), midnight))))
        }
    }
    private func now() async -> Moment {
        do { return Moment(date: Date(), v: try await Account.shared.today()) } catch {
            switch error as? Trouble {
            case .signin: return Moment(date: Date(), note: "افتح سعراتي، واربط الودجت من «هدفي».")
            case .goal: return Moment(date: Date(), note: "افتح سعراتي وحدد هدفك اليومي أول.")
            case .group: return Moment(date: Date(), note: "ما قدرت أوصل لبيانات التطبيق. رمز المشكلة: \(Box.report)")
            default:
                guard let v = await Account.shared.saved() else { return Moment(date: Date(), note: "ما قدرت أوصل لبياناتك. بيحاول مرة ثانية لحاله.") }
                let f = DateFormatter()
                f.locale = Locale(identifier: "en_US_POSIX")
                f.dateFormat = "H:mm"
                return Moment(date: Date(), v: v, old: "آخر تحديث \(f.string(from: v.at))")
            }
        }
    }
}

struct Face: View {
    @Environment(\.widgetFamily) private var family
    let e: Moment
    var body: some View {
        Group {
            if let v = e.v {
                switch family {
                case .accessoryCircular: CircleFace(v: v)
                case .accessoryRectangular: LineFace(v: v)
                case .accessoryInline: Text(LineFace.short(v))
                case .systemMedium: MediumFace(v: v, old: e.old)
                default: SmallFace(v: v, old: e.old)
                }
            } else if family == .accessoryCircular { Image(systemName: "person.crop.circle.badge.exclamationmark") } else { NoteFace(text: e.note ?? "").foregroundStyle(Paint.light) }
        }
        .containerBackground(Paint.night, for: .widget)
    }
}

@main
struct CaloriesWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "space.moath.calories.today", provider: Feed()) { Face(e: $0) }
            .configurationDisplayName("سعراتي")
            .description("السعرات الباقية والماكروز والموية والخطوات.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}
