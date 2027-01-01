// The widget's own sign-in and its numbers. Used by the app (to sign the widget in) and by the widget.
// The widget never shares the page's sign-in: two holders of one refresh token would sign each other out.
import Foundation
import Security

enum Trouble: String, Error { case signin, wrong, busy, goal, server, group }

// What the app was really signed with. SideStore adds the account's team to the group's name ("group.….TEAMID"),
// and the only place that says so is the profile it puts inside the app and inside the widget.
struct Signing {
    var groups: [String] = [], team: String?
    init(_ profile: Data?) {
        guard let d = profile, let a = d.range(of: Data("<plist".utf8)), let b = d.range(of: Data("</plist>".utf8), in: a.lowerBound..<d.endIndex),
              let plist = try? PropertyListSerialization.propertyList(from: d.subdata(in: a.lowerBound..<b.upperBound), format: nil) as? [String: Any],
              let rights = plist["Entitlements"] as? [String: Any] else { return }
        groups = rights["com.apple.security.application-groups"] as? [String] ?? []
        team = (rights["application-identifier"] as? String)?.split(separator: ".").first.map(String.init)
    }
    static let mine = Signing(Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision").flatMap { try? Data(contentsOf: $0) })
}

// Where the app and the widget meet: the shared folder, or the shared keychain if the folder is not there.
enum Box {
    private static let id = "space.moath.calories"
    static let folder: URL? = {
        let signed = Signing.mine, older = Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String] ?? []
        let ours = (signed.groups + older).filter { $0.contains(id) }
        for name in ours + (signed.team.map { ["group.\(id).\($0)"] } ?? []) + ["group.\(id)"] {
            if let url = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: name) { return url }
        }
        return nil
    }()
    private static func item(_ name: String) -> [CFString: Any]? {
        Signing.mine.team.map { [kSecClass: kSecClassGenericPassword, kSecAttrAccessGroup: "\($0).\(id)", kSecAttrService: id, kSecAttrAccount: name] }
    }
    private static let keychain: Bool = {
        guard var q = item("check") else { return false }
        SecItemDelete(q as CFDictionary)
        q[kSecValueData] = Data([1])
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
    }()
    static let ready = folder != nil || keychain
    // Shown in the widget when nothing works, to tell which part is missing.
    static let report = "P\(Signing.mine.team == nil ? 0 : 1)G\(Signing.mine.groups.count)F\(folder == nil ? 0 : 1)K\(keychain ? 1 : 0)"

    static func read(_ name: String) -> Data? {
        if let folder { return try? Data(contentsOf: folder.appendingPathComponent(name)) }
        guard keychain, var q = item(name) else { return nil }
        q[kSecReturnData] = true
        var out: CFTypeRef?
        return SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess ? out as? Data : nil
    }
    // Readable on the Lock Screen, but not before the first unlock after a restart.
    static func write(_ name: String, _ data: Data) throws {
        if let folder { return try data.write(to: folder.appendingPathComponent(name), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }
        guard keychain, var q = item(name) else { throw Trouble.group }
        SecItemDelete(q as CFDictionary)
        q[kSecValueData] = data
        q[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        guard SecItemAdd(q as CFDictionary, nil) == errSecSuccess else { throw Trouble.group }
    }
    static func remove(_ name: String) {
        if let folder { try? FileManager.default.removeItem(at: folder.appendingPathComponent(name)) } else if let q = item(name) { SecItemDelete(q as CFDictionary) }
    }
}

struct Session: Codable { var access: String, refresh: String, until: Date, uid: String }

struct Numbers: Codable {
    var day: String, at: Date, goal: Double, food = 0.0, burned = 0.0
    var got = [0.0, 0.0, 0.0], want = [0.0, 0.0, 0.0] // protein, carbs, fat
    var water = 0.0, cups = 8.0, steps: Double?
    var left: Int { Int((goal + burned - food).rounded()) }
    var part: Double { min(1, max(0, food / max(1, goal + burned))) }
}

actor Account {
    static let shared = Account()
    private let base = "https://frxmcluxpsodngngkfop.supabase.co", key = "sb_publishable_XIJIxxKrw6_FrFANt6eCFQ_NlvlDwV0"
    private let file = "session.json", last = "last.json"
    private var renewing: Task<Session, Error>?

    nonisolated var linked: Bool { Box.read("session.json") != nil }

    private func call(_ path: String, method: String = "GET", body: [String: Any]? = nil, token: String? = nil, wait: Double = 12) async throws -> (Int, Any?) {
        guard let url = URL(string: base + path) else { throw Trouble.server }
        var r = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: wait)
        r.httpMethod = method
        r.setValue(key, forHTTPHeaderField: "apikey")
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token { r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let body { r.httpBody = try JSONSerialization.data(withJSONObject: body) }
        let (data, response) = try await URLSession.shared.data(for: r)
        return ((response as? HTTPURLResponse)?.statusCode ?? 0, try? JSONSerialization.jsonObject(with: data))
    }
    private func keep(_ reply: Any?) throws -> Session {
        guard let d = reply as? [String: Any], let a = d["access_token"] as? String, let r = d["refresh_token"] as? String,
              let life = (d["expires_in"] as? NSNumber)?.doubleValue, let uid = (d["user"] as? [String: Any])?["id"] as? String else { throw Trouble.server }
        let s = Session(access: a, refresh: r, until: Date().addingTimeInterval(life - 120), uid: uid)
        try Box.write(file, JSONEncoder().encode(s))
        return s
    }
    // The password is used once here and never saved.
    func signIn(_ mail: String, _ password: String) async throws {
        guard Box.ready else { throw Trouble.group }
        let (status, d) = try await call("/auth/v1/token?grant_type=password", method: "POST", body: ["email": mail, "password": password])
        guard status == 200 else { throw status == 400 ? Trouble.wrong : status == 429 ? Trouble.busy : Trouble.server }
        _ = try keep(d)
        Box.remove(last)
    }
    private func session() async throws -> Session {
        guard Box.ready else { throw Trouble.group }
        guard let data = Box.read(file), let s = try? JSONDecoder().decode(Session.self, from: data) else { throw Trouble.signin }
        if Date() < s.until { return s }
        // Several widgets can ask at once; they share one renewal.
        if let renewing { return try await renewing.value }
        let task = Task { try await renew(s) }
        renewing = task
        defer { renewing = nil }
        return try await task.value
    }
    private func renew(_ s: Session) async throws -> Session {
        let (status, d) = try await call("/auth/v1/token?grant_type=refresh_token", method: "POST", body: ["refresh_token": s.refresh])
        if status == 200 { return try keep(d) }
        if [400, 401, 403].contains(status) { Box.remove(file); throw Trouble.signin }
        throw Trouble.server
    }

    private func rows(_ s: Session, _ query: String) async throws -> [[String: Any]] {
        let (status, d) = try await call("/rest/v1/items?select=id,data&user_id=eq.\(s.uid)&\(query)", token: s.access)
        guard status == 200, let list = d as? [[String: Any]] else { throw status == 401 ? Trouble.signin : Trouble.server }
        return list.compactMap { $0["data"] as? [String: Any] }
    }
    func today() async throws -> Numbers {
        let s = try await session(), day = Self.day()
        // Newest Fitbit numbers first, if a band is linked. The rest still loads without them.
        if let link = try? await rows(s, "col=eq.cal-fitbit&id=eq.me"), let row = link.first, row["dead"] as? Bool != true {
            _ = try? await call("/functions/v1/fitbit", method: "POST", body: ["action": "sync", "day": day], token: s.access, wait: 10)
        }
        async let a = rows(s, "col=eq.cal-set&id=eq.me"), b = rows(s, "col=eq.cal-log&data-%3E%3Ed=eq.\(day)"), c = rows(s, "col=eq.cal-weight&order=id.desc&limit=1")
        async let d = rows(s, "col=eq.cal-water&id=eq.\(day)"), e = rows(s, "col=eq.cal-steps&id=eq.\(day)")
        let (set, log, weight, water, steps) = try await (a, b, c, d, e)
        guard let me = set.first else { throw Trouble.goal }
        func n(_ x: [String: Any]?, _ k: String) -> Double? { (x?[k] as? NSNumber)?.doubleValue }
        var v = Numbers(day: day, at: Date(), goal: n(me, "goal") ?? 2000)
        for x in log {
            if x["meal"] as? String == "ex" { v.burned += n(x, "k") ?? 0; continue }
            v.food += n(x, "k") ?? 0
            for (i, k) in ["p", "c", "f"].enumerated() { v.got[i] += n(x, k) ?? 0 }
        }
        let pins = (me["pins"] as? [[Any]] ?? []).compactMap { p -> (String, Double)? in
            guard p.count == 2, let k = p[0] as? String, let g = p[1] as? NSNumber else { return nil }
            return (k, g.doubleValue)
        }
        v.want = macros(v.goal, n(weight.first, "kg") ?? n(me, "kg") ?? 70, n(me, "cm") ?? 170, pins)
        v.water = (n(water.first, "ml") ?? 0) / 250
        v.cups = n(me, "cups") ?? 8
        v.steps = n(steps.first, "n")
        try? Box.write(last, JSONEncoder().encode(v))
        return v
    }
    // Today's last numbers, for when there is no connection. Never yesterday's.
    func saved() -> Numbers? {
        Box.read(last).flatMap { try? JSONDecoder().decode(Numbers.self, from: $0) }.flatMap { $0.day == Self.day() ? $0 : nil }
    }
    static func day(_ date: Date = Date()) -> String {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = .current
        let p = c.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", p.year!, p.month!, p.day!)
    }
}

// Mirrors `macros` in calories/goal.js and calories/widget.js: change all three together.
func macros(_ kcal: Double, _ kg: Double, _ cm: Double, _ pins: [(String, Double)] = []) -> [Double] {
    let per = ["p": 4.0, "c": 4.0, "f": 9.0], lean = min(kg, 25 * pow(cm / 100, 2))
    var usual = ["p": min(1.6 * lean * 4, kcal * 0.35), "f": kcal * 0.28]
    usual["c"] = max(0, kcal - usual["p"]! - usual["f"]!)
    var kept = Array(pins.filter { per[$0.0] != nil }.suffix(2))
    func spent() -> Double { kept.reduce(0) { $0 + $1.1 * per[$1.0]! } }
    while kept.count > 1 && spent() > kcal { kept.removeFirst() }
    var out: [String: Double] = [:]
    for (k, g) in kept { out[k] = g }
    let open = ["p", "f", "c"].filter { out[$0] == nil }
    var rest = max(0, kcal - spent()), parts = open.reduce(0) { $0 + usual[$1]! }
    for (i, k) in open.enumerated() {
        let share = i == open.count - 1 ? rest : parts > 0 ? rest * usual[k]! / parts : 0
        out[k] = (share / per[k]!).rounded()
        rest = max(0, rest - out[k]! * per[k]!)
        parts -= usual[k]!
    }
    return ["p", "c", "f"].map { out[$0] ?? 0 }
}
