// Оболочка для iPhone: показывает страницу, даёт ей соединение с адаптером ELM327 по Wi-Fi и сохраняет отчёты.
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
        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.isOpaque = false
        web.uiDelegate = self
        web.navigationDelegate = self
        let wait = UILabel(frame: view.bounds) // виден, пока страница не нарисовалась
        wait.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        wait.text = "Загрузка…"
        wait.textAlignment = .center
        wait.textColor = .secondaryLabel
        view.addSubview(wait)
        view.addSubview(web)
        load()
        #if targetEnvironment(simulator)
        if let js = env["OBD_JS"] { // нажатия для автоматической проверки, в сборку для телефона не входит
            Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.web.evaluateJavaScript(js, completionHandler: nil) }
        }
        #endif
    }

    private func load() {
        let page = Bundle.main.url(forResource: "index", withExtension: "html")!
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    // Пока приложение свёрнуто, система может выгрузить страницу. Без этого остался бы пустой экран.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        close()
        load()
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
        case "save", "send":
            jobs.append(Job(name: (m["name"] as? String ?? "Отчёт").replacingOccurrences(of: "/", with: "-"),
                            html: m["html"] as? String ?? "", log: m["log"] as? String ?? "", send: op == "send"))
            if printer == nil { nextReport() }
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

    // Отчёты готовятся по одному: PDF для чтения и текстовый журнал обмена рядом с ним.
    private struct Job { let name, html, log: String; let send: Bool }
    private var jobs: [Job] = []
    private var printer: PdfPrinter?

    private func nextReport() {
        guard let job = jobs.first else { return }
        let p = PdfPrinter()
        printer = p
        view.insertSubview(p.web, at: 0) // под страницей: вне экрана система может не отрисовать отчёт
        p.make(job.html) { [weak self] pdf in
            guard let self = self else { return }
            p.web.removeFromSuperview()
            self.jobs.removeFirst()
            self.printer = nil
            self.store(job, pdf)
            self.nextReport()
        }
    }

    private func store(_ job: Job, _ pdf: Data?) {
        let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let file = dir.appendingPathComponent(job.name + (pdf == nil ? ".html" : ".pdf"))
        let log = dir.appendingPathComponent(job.name + ", журнал.txt")
        do {
            try (pdf ?? Data(job.html.utf8)).write(to: file, options: .atomic)
            if pdf != nil { try? FileManager.default.removeItem(at: dir.appendingPathComponent(job.name + ".html")) } // замена прошлой неудачной попытки
            if !job.log.isEmpty { try Data(job.log.utf8).write(to: log, options: .atomic) }
            emit("saved", file.lastPathComponent)
        } catch {
            return emit("unsaved", error.localizedDescription)
        }
        guard job.send else { return }
        let items = [file, log].filter { FileManager.default.fileExists(atPath: $0.path) }
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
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

// Превращает страницу отчёта в PDF формата A4. Если не вышло, возвращает nil, и отчёт сохраняется как HTML.
final class PdfPrinter: NSObject, WKNavigationDelegate {
    private final class A4: UIPrintPageRenderer {
        override var paperRect: CGRect { CGRect(x: 0, y: 0, width: 595, height: 842) }
        override var printableRect: CGRect { paperRect.insetBy(dx: 34, dy: 34) }
    }
    let web: WKWebView
    private var done: ((Data?) -> Void)?

    override init() {
        let config = WKWebViewConfiguration()
        config.defaultWebpagePreferences.allowsContentJavaScript = false
        web = WKWebView(frame: CGRect(x: 0, y: 0, width: 595, height: 842), configuration: config)
        super.init()
        web.navigationDelegate = self
    }

    func make(_ html: String, done: @escaping (Data?) -> Void) {
        self.done = done
        web.loadHTMLString(html, baseURL: nil)
        DispatchQueue.main.asyncAfter(deadline: .now() + 45) { [weak self] in self?.finish(nil) }
    }

    private func finish(_ pdf: Data?) {
        let f = done
        done = nil
        f?(pdf)
    }

    func webView(_ w: WKWebView, didFinish navigation: WKNavigation!) {
        let pages = A4(), out = NSMutableData()
        pages.addPrintFormatter(w.viewPrintFormatter(), startingAtPageAt: 0)
        let count = pages.numberOfPages
        guard count > 0 else { return finish(nil) }
        UIGraphicsBeginPDFContextToData(out, pages.paperRect, nil)
        pages.prepare(forDrawingPages: NSRange(location: 0, length: count))
        for i in 0..<count {
            UIGraphicsBeginPDFPage()
            pages.drawPage(at: i, in: pages.paperRect)
        }
        UIGraphicsEndPDFContext()
        finish(out as Data)
    }

    func webView(_ w: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { finish(nil) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { finish(nil) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { finish(nil) }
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
