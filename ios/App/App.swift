// سعراتي and نشاطي for iPhone: one source, two apps. Info.plist says which page each one opens (see project.yml). The app shows the live page, so a change to the website is a change to the app.
// Only changes to this folder need a new IPA.
import UIKit
import WebKit

let section = Bundle.main.object(forInfoDictionaryKey: "Section") as? String ?? "calories"
let home = URL(string: "https://moath.space/\(section)/")!
let night = UIColor(red: 11 / 255, green: 12 / 255, blue: 16 / 255, alpha: 1)

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        window = UIWindow(frame: UIScreen.main.bounds)
        window?.backgroundColor = night
        window?.rootViewController = PageController()
        window?.makeKeyAndVisible()
        return true
    }
}

final class PageController: UIViewController, WKNavigationDelegate, WKUIDelegate {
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
        config.applicationNameForUserAgent = "Saarati/1.0"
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

    private func inside(_ url: URL) -> Bool { url.scheme == "https" && url.host == home.host && url.path.hasPrefix("/" + section) }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, action.targetFrame?.isMainFrame != false else { return decisionHandler(.allow) }
        if inside(url) || url.scheme == "about" { return decisionHandler(.allow) }
        if url.scheme == "https" { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    // The phone asks for the camera once; this stops the page from asking again every time.
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(origin.host == home.host && type == .camera ? .grant : .deny)
    }
}
