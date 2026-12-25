// Оболочка для iPhone: показывает страницу и даёт ей соединение с адаптером ELM327 по Wi-Fi.
import Network
import UIKit
import WebKit

final class Page: UIViewController, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate {
    private var web: WKWebView!
    private var conn: NWConnection?
    private let env = ProcessInfo.processInfo.environment

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemGroupedBackground
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "obd")
        if env["OBD_AUTORUN"] != nil {
            config.userContentController.addUserScript(WKUserScript(
                source: "window.OBD_AUTORUN = true", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.isOpaque = false
        web.uiDelegate = self
        web.navigationDelegate = self
        view.addSubview(web)
        let page = Bundle.main.url(forResource: "index", withExtension: "html")!
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    // Наружу страница не ходит: разрешён только вложенный файл.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.isFileURL == true ? .allow : .cancel)
    }

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let op = m["op"] as? String else { return }
        let data = m["data"] as? String ?? ""
        switch op {
        case "open": open()
        case "write": conn?.send(content: Data(data.utf8), completion: .contentProcessed { _ in })
        case "close": close()
        case "share": share(data)
        default: break
        }
    }

    private func open() {
        close()
        let tcp = NWProtocolTCP.Options()
        tcp.noDelay = true
        tcp.connectionTimeout = 5
        let params = NWParameters(tls: nil, tcp: tcp)
        #if !targetEnvironment(simulator)
        params.requiredInterfaceType = .wifi // иначе iPhone может уйти в мобильную сеть
        #endif
        let c = NWConnection(host: NWEndpoint.Host(env["OBD_HOST"] ?? "192.168.0.10"), port: 35000, using: params)
        conn = c
        c.stateUpdateHandler = { [weak self, weak c] state in
            guard let self = self, let c = c, c === self.conn else { return }
            switch state {
            case .ready:
                UIApplication.shared.isIdleTimerDisabled = true
                self.emit("open")
                self.receive(c)
            case .failed: self.lost(c)
            default: break // при ожидании сети страница сама повторит через 5 секунд
            }
        }
        c.start(queue: .main)
    }

    private func receive(_ c: NWConnection) {
        c.receive(minimumIncompleteLength: 1, maximumLength: 4096) { [weak self] data, _, done, error in
            guard let self = self, c === self.conn else { return }
            if let d = data, !d.isEmpty { self.emit("data", String(decoding: d, as: UTF8.self)) }
            if done || error != nil { self.lost(c) } else { self.receive(c) }
        }
    }

    private func lost(_ c: NWConnection) {
        guard c === conn else { return }
        close()
        emit("close")
    }

    private func close() {
        let c = conn
        conn = nil
        c?.cancel()
        UIApplication.shared.isIdleTimerDisabled = false
    }

    private func emit(_ type: String, _ data: String = "") {
        guard let json = try? JSONSerialization.data(withJSONObject: [type, data]),
              let args = String(data: json, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.obdEvent(...\(args))", completionHandler: nil)
    }

    private func share(_ text: String) {
        let sheet = UIActivityViewController(activityItems: [text], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        present(sheet, animated: true)
    }

    // Окно ввода названия блока и расшифровки.
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "Отмена", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "Сохранить", style: .default) { _ in completionHandler(a.textFields?.first?.text ?? "") })
        present(a, animated: true)
    }
}

final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = Page()
        w.makeKeyAndVisible()
        window = w
        return true
    }
}

UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(AppDelegate.self))
