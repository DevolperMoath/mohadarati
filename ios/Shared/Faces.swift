// What the widget looks like, in every size. Kept apart from WidgetKit so the app's debug build can draw it for a picture.
import SwiftUI

enum Paint {
    static let night = Color(red: 11 / 255, green: 12 / 255, blue: 16 / 255), shade = Color(red: 42 / 255, green: 48 / 255, blue: 64 / 255)
    static let halo = Color(red: 159 / 255, green: 178 / 255, blue: 220 / 255), light = Color(red: 242 / 255, green: 245 / 255, blue: 1)
}
func whole(_ x: Double) -> String { Int(x.rounded()).formatted(.number.locale(Locale(identifier: "en_US"))) }
private func cups(_ x: Double) -> String { x.formatted(.number.precision(.fractionLength(0...1)).locale(Locale(identifier: "en_US"))) }

struct Dial: View {
    let v: Numbers
    var body: some View {
        GeometryReader { g in
            let w = g.size.width, line = w / 26
            ZStack {
                Circle().stroke(Paint.shade, lineWidth: line / 2)
                Circle().trim(from: 0, to: v.part).stroke(Paint.halo.opacity(0.22), style: .init(lineWidth: line * 2.4, lineCap: .round)).rotationEffect(.degrees(-90))
                Circle().trim(from: 0, to: v.part).stroke(Paint.light, style: .init(lineWidth: line, lineCap: .round)).rotationEffect(.degrees(-90))
                VStack(spacing: 0) {
                    Text(whole(Double(abs(v.left)))).font(.system(size: w * 0.25, weight: .light)).monospacedDigit().foregroundStyle(Paint.light)
                    Text(v.left < 0 ? "فوق الهدف" : "سعرة باقية").font(.system(size: w * 0.1)).foregroundStyle(Paint.halo)
                }
                .lineLimit(1).minimumScaleFactor(0.6).padding(line * 3)
            }
            .padding(line * 1.3)
            // The ring fills clockwise in both languages.
            .environment(\.layoutDirection, .leftToRight)
        }
        .aspectRatio(1, contentMode: .fit)
    }
}

struct SmallFace: View {
    let v: Numbers, old: String?
    var body: some View {
        VStack(spacing: 4) {
            Dial(v: v)
            Text(old ?? "بروتين \(whole(v.got[0])) من \(whole(v.want[0])) جم").font(.system(size: 11)).foregroundStyle(Paint.halo).lineLimit(1).minimumScaleFactor(0.7)
        }
        .environment(\.layoutDirection, .rightToLeft)
    }
}

struct MediumFace: View {
    let v: Numbers, old: String?
    var body: some View {
        HStack(spacing: 18) {
            Dial(v: v)
            VStack(alignment: .leading, spacing: 8) {
                ForEach(Array(["بروتين", "كارب", "دهون"].enumerated()), id: \.offset) { i, name in
                    VStack(spacing: 3) {
                        HStack {
                            Text(name).foregroundStyle(Paint.halo)
                            Spacer()
                            Text("\u{2066}\(whole(v.got[i])) / \(whole(v.want[i]))\u{2069}").monospacedDigit().foregroundStyle(Paint.light)
                        }
                        GeometryReader { g in
                            ZStack(alignment: .leading) {
                                Capsule().fill(Paint.shade)
                                Capsule().fill(Paint.light).frame(width: g.size.width * min(1, v.want[i] > 0 ? v.got[i] / v.want[i] : 0))
                            }
                        }
                        .frame(height: 4)
                    }
                }
                HStack {
                    Text("موية \(cups(v.water)) من \(cups(v.cups))")
                    Spacer()
                    if let s = v.steps { Text("\(whole(s)) خطوة") }
                }
                .foregroundStyle(Paint.light)
                if let old { Text(old).font(.system(size: 10)).foregroundStyle(Paint.halo) }
            }
            .font(.system(size: 12)).lineLimit(1).minimumScaleFactor(0.7)
        }
        .environment(\.layoutDirection, .rightToLeft)
    }
}

// Lock Screen
struct CircleFace: View {
    let v: Numbers
    var body: some View {
        ZStack {
            Circle().stroke(.white.opacity(0.3), lineWidth: 4)
            Circle().trim(from: 0, to: v.part).stroke(.white, style: .init(lineWidth: 4, lineCap: .round)).rotationEffect(.degrees(-90))
            Text(whole(Double(v.left))).font(.system(size: 15, weight: .semibold)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6).padding(7)
        }
        .padding(2)
        .environment(\.layoutDirection, .leftToRight)
    }
}
struct LineFace: View {
    let v: Numbers
    static func short(_ v: Numbers) -> String { v.left < 0 ? "فوق الهدف \(whole(Double(-v.left))) سعرة" : "باقي \(whole(Double(v.left))) سعرة" }
    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(Self.short(v)).font(.system(size: 16, weight: .semibold))
            Text("بروتين \(whole(v.got[0])) من \(whole(v.want[0])) جم").font(.system(size: 13))
            Text(v.steps.map { "الخطوات \(whole($0))" } ?? "موية \(cups(v.water)) من \(cups(v.cups))").font(.system(size: 13))
        }
        .lineLimit(1).minimumScaleFactor(0.7)
        .frame(maxWidth: .infinity, alignment: .leading)
        .environment(\.layoutDirection, .rightToLeft)
    }
}
struct NoteFace: View {
    let text: String
    var body: some View { Text(text).font(.system(size: 13)).multilineTextAlignment(.center).minimumScaleFactor(0.7).environment(\.layoutDirection, .rightToLeft) }
}
