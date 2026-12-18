import SwiftUI
import UIKit
import WebKit

struct MarketWebView: UIViewRepresentable {
    private let liveURL = URL(string: "https://on654932-lang.github.io/market-pulse/")!

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true

        let webView = WKWebView(frame: .zero, configuration: config)
        let darkBg = UIColor(red: 2.0 / 255.0, green: 6.0 / 255.0, blue: 23.0 / 255.0, alpha: 1.0)
        webView.isOpaque = false
        webView.backgroundColor = darkBg
        webView.scrollView.backgroundColor = darkBg
        webView.allowsBackForwardNavigationGestures = true
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator

        let refresh = UIRefreshControl()
        refresh.tintColor = UIColor(red: 14.0 / 255.0, green: 165.0 / 255.0, blue: 233.0 / 255.0, alpha: 1.0)
        refresh.addTarget(
            context.coordinator,
            action: #selector(Coordinator.handleRefresh(_:)),
            for: .valueChanged
        )
        webView.scrollView.refreshControl = refresh
        context.coordinator.webView = webView

        let req = URLRequest(
            url: liveURL,
            cachePolicy: .reloadRevalidatingCacheData,
            timeoutInterval: 12
        )
        webView.load(req)
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        weak var webView: WKWebView?
        private var didFallbackToLocal = false

        @objc func handleRefresh(_ sender: UIRefreshControl) {
            if let url = URL(string: "https://on654932-lang.github.io/market-pulse/") {
                didFallbackToLocal = false
                webView?.load(URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 12))
            } else {
                webView?.reload()
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.9) {
                sender.endRefreshing()
            }
        }

        func webView(
            _ webView: WKWebView,
            createWebViewWith configuration: WKWebViewConfiguration,
            for navigationAction: WKNavigationAction,
            windowFeatures: WKWindowFeatures
        ) -> WKWebView? {
            if let url = navigationAction.request.url {
                UIApplication.shared.open(url)
            }
            return nil
        }

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            guard let url = navigationAction.request.url else {
                decisionHandler(.allow)
                return
            }
            if url.isFileURL {
                decisionHandler(.allow)
                return
            }
            if let host = url.host?.lowercased(), host != "on654932-lang.github.io" {
                if navigationAction.navigationType == .linkActivated {
                    UIApplication.shared.open(url)
                    decisionHandler(.cancel)
                    return
                }
            }
            decisionHandler(.allow)
        }

        func webView(
            _ webView: WKWebView,
            didFailProvisionalNavigation navigation: WKNavigation!,
            withError error: Error
        ) {
            loadLocalBundleFallback(in: webView)
        }

        private func loadLocalBundleFallback(in webView: WKWebView) {
            guard !didFallbackToLocal else { return }
            didFallbackToLocal = true
            if let bundleDir = Bundle.main.url(forResource: "WebBundle", withExtension: nil) {
                let indexURL = bundleDir.appendingPathComponent("index.html")
                webView.loadFileURL(indexURL, allowingReadAccessTo: bundleDir)
            }
        }
    }
}
