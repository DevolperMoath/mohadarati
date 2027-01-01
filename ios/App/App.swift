// سعراتي for iPhone. The app shows the live page, so a change to the website is a change to the app.
// Only changes to this folder need a new IPA.
import SwiftUI
import UIKit
import WebKit
import WidgetKit

let home = URL(string: "https://moath.space/calories/")!
let night = UIColor(red: 11 / 255, green: 12 / 255, blue: 16 / 255, alpha: 1)

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        window = UIWindow(frame: UIScreen.main.bounds)
        window?.backgroundColor = night
        window?.rootViewController = PageController()
        #if DEBUG
        // For the build's picture of the widget.
        if CommandLine.arguments.contains("-widget-picture") { window?.rootViewController = UIHostingController(rootView: Gallery()) }
        #endif
        window?.makeKeyAndVisible()
        return true
    }
    // Whatever was logged is saved by now, so the widget can fetch it.
    func applicationDidEnterBackground(_ application: UIApplication) { WidgetCenter.shared.reloadAllTimelines() }
}

#if DEBUG
struct Gallery: View {
    static let profile = Data([0x30, 0x82, 0xff, 0x00]) + Data("""
    <?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>Entitlements</key><dict><key>application-identifier</key><string>ABCDE12345.space.moath.calories</string><key>com.apple.security.application-groups</key><array><string>group.space.moath.calories.ABCDE12345</string></array></dict></dict></plist>
    """.utf8) + Data([0xff, 0xfe, 0x00])
    let v = Numbers(day: "", at: Date(), goal: 2200, food: 1350, burned: 180, got: [78, 150, 41], want: macros(2200, 75, 175), water: 5, cups: 8, steps: 6240)
    var body: some View {
        VStack(spacing: 24) {
            SmallFace(v: v, old: nil).padding(16).frame(width: 170, height: 170).background(Paint.night, in: .rect(cornerRadius: 24))
            MediumFace(v: v, old: "آخر تحديث 9:41").padding(16).frame(width: 364, height: 170).background(Paint.night, in: .rect(cornerRadius: 24))
            CircleFace(v: v).frame(width: 72, height: 72)
            LineFace(v: v).frame(width: 172, height: 76)
            NoteFace(text: "افتح سعراتي، واربط الودجت من «هدفي».").frame(width: 138)
            // Reads a made-up profile the way SideStore writes one.
            Text(Signing(Self.profile).groups.joined() + " " + (Signing(Self.profile).team ?? "-") + " " + Box.report).font(.caption2)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity).foregroundStyle(.white).background(.indigo)
    }
}
#endif

final class PageController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
    private var web: WKWebView!
    private let notice = UIStackView()
    private var failed = false

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = night
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        // The page reads this name to know that it is inside the app.
        config.applicationNameForUserAgent = "Saarati/1.1"
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "widget")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = night
        web.scrollView.backgroundColor = night
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        fill(web)
        buildNotice()
        load()
        NotificationCenter.default.addObserver(self, selector: #selector(back), name: UIApplication.willEnterForegroundNotification, object: nil)
    }

    private func fill(_ child: UIView) {
        child.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(child)
        NSLayoutConstraint.activate([
            child.topAnchor.constraint(equalTo: view.topAnchor), child.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            child.leadingAnchor.constraint(equalTo: view.leadingAnchor), child.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])
    }

    private func buildNotice() {
        let text = UILabel()
        text.text = "ما فيه اتصال بالإنترنت."
        text.textColor = .white
        text.font = .preferredFont(forTextStyle: .title3)
        var style = UIButton.Configuration.filled()
        style.title = "جرّب مرة ثانية"
        style.baseBackgroundColor = .white
        style.baseForegroundColor = night
        style.cornerStyle = .capsule
        style.contentInsets = .init(top: 14, leading: 28, bottom: 14, trailing: 28)
        let button = UIButton(configuration: style, primaryAction: UIAction { [weak self] _ in self?.load() })
        notice.axis = .vertical
        notice.alignment = .center
        notice.spacing = 20
        notice.addArrangedSubview(text)
        notice.addArrangedSubview(button)
        notice.isHidden = true
        notice.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(notice)
        NSLayoutConstraint.activate([notice.centerXAnchor.constraint(equalTo: view.centerXAnchor), notice.centerYAnchor.constraint(equalTo: view.centerYAnchor)])
    }

    // Always asks the server for the page, so the newest version opens.
    private func load() {
        failed = false
        notice.isHidden = true
        web.isHidden = false
        web.load(URLRequest(url: home, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20))
    }

    @objc private func back() { if failed { load() } }

    private func fail(_ error: Error) {
        if (error as NSError).code == NSURLErrorCancelled { return }
        // 102: the page was handed to Safari instead.
        if (error as NSError).domain == "WebKitErrorDomain" && (error as NSError).code == 102 { return }
        failed = true
        web.isHidden = true
        notice.isHidden = false
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { fail(error) }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { fail(error) }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }

    private func inside(_ url: URL) -> Bool { url.scheme == "https" && url.host == home.host && url.path.hasPrefix("/calories") }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, action.targetFrame?.isMainFrame != false else { return decisionHandler(.allow) }
        if inside(url) || url.scheme == "about" { return decisionHandler(.allow) }
        if url.scheme == "https" { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    // The page asks whether the widget is signed in, and passes the sign-in typed there. Only our own page may.
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        let from = message.frameInfo
        guard from.isMainFrame, from.securityOrigin.protocol == "https", from.securityOrigin.host == home.host, let body = message.body as? [String: Any] else { return replyHandler(nil, "denied") }
        guard body["type"] as? String == "link", let mail = body["mail"] as? String, let password = body["pw"] as? String else {
            return replyHandler(!Box.ready ? "group" : Account.shared.linked ? "on" : "off", nil)
        }
        Task { @MainActor in
            do {
                try await Account.shared.signIn(mail, password)
                WidgetCenter.shared.reloadAllTimelines()
                replyHandler("on", nil)
            } catch { replyHandler((error as? Trouble ?? .server).rawValue, nil) }
        }
    }

    // The phone asks for the camera once; this stops the page from asking again every time.
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(origin.host == home.host && type == .camera ? .grant : .deny)
    }
}
