import UIKit
import WebKit
import AuthenticationServices
import CryptoKit
import Security

private final class LocalAssetSchemeHandler: NSObject, WKURLSchemeHandler {
    private let webRootURL: URL

    init(webRootURL: URL) {
        self.webRootURL = webRootURL.standardizedFileURL
        super.init()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let reqURL = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }

        var relPath = reqURL.path
        while relPath.hasPrefix("/") {
            relPath.removeFirst()
        }
        if relPath.isEmpty {
            relPath = "index.html"
        }

        let targetURL = webRootURL.appendingPathComponent(relPath).standardizedFileURL
        guard targetURL.path.hasPrefix(webRootURL.path),
              FileManager.default.fileExists(atPath: targetURL.path),
              let data = try? Data(contentsOf: targetURL) else {
            let notFound = HTTPURLResponse(
                url: reqURL,
                statusCode: 404,
                httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": "text/plain; charset=utf-8"]
            )!
            urlSchemeTask.didReceive(notFound)
            urlSchemeTask.didReceive(Data("Not Found".utf8))
            urlSchemeTask.didFinish()
            return
        }

        let mime = Self.mimeType(for: targetURL.pathExtension.lowercased())
        let response = HTTPURLResponse(
            url: reqURL,
            statusCode: 200,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": mime,
                "Content-Length": "\(data.count)",
                "Cache-Control": "no-cache"
            ]
        )!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        // Synchronous local file responses complete immediately
    }

    private static func mimeType(for ext: String) -> String {
        switch ext {
        case "html": return "text/html; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "js": return "application/javascript; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "webmanifest": return "application/manifest+json; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "ico": return "image/x-icon"
        default: return "application/octet-stream"
        }
    }
}

final class MainViewController: UIViewController, WKScriptMessageHandler, WKUIDelegate, ASWebAuthenticationPresentationContextProviding {
    private var webView: WKWebView!
    private var authSession: ASWebAuthenticationSession?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor { trait in
            trait.userInterfaceStyle == .dark
                ? UIColor(red: 0.055, green: 0.071, blue: 0.082, alpha: 1.0)
                : UIColor(red: 0.953, green: 0.961, blue: 0.965, alpha: 1.0)
        }

        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true

        if let webRoot = Bundle.main.resourceURL?.appendingPathComponent("WebApp") {
            let handler = LocalAssetSchemeHandler(webRootURL: webRoot)
            config.setURLSchemeHandler(handler, forURLScheme: "subradar")
        }

        let bridgeScript = WKUserScript(
            source: Self.nativeBridgeJS,
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        config.userContentController.addUserScript(bridgeScript)
        config.userContentController.add(self, name: "subradar")

        let wv = WKWebView(frame: .zero, configuration: config)
        wv.translatesAutoresizingMaskIntoConstraints = false
        wv.uiDelegate = self
        wv.isOpaque = false
        wv.backgroundColor = .clear
        wv.scrollView.backgroundColor = .clear
        wv.scrollView.contentInsetAdjustmentBehavior = .never
        wv.scrollView.bounces = true

        view.addSubview(wv)
        NSLayoutConstraint.activate([
            wv.topAnchor.constraint(equalTo: view.topAnchor),
            wv.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            wv.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            wv.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])

        self.webView = wv

        if let startURL = URL(string: "subradar://app/index.html") {
            wv.load(URLRequest(url: startURL))
        }
    }

    deinit {
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "subradar")
    }

    // MARK: - ASWebAuthenticationPresentationContextProviding

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        return view.window ?? ASPresentationAnchor()
    }

    // MARK: - WKUIDelegate

    func webView(
        _ webView: WKWebView,
        runJavaScriptAlertPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping () -> Void
    ) {
        let alert = UIAlertController(title: "SubRadar", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptConfirmPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping (Bool) -> Void
    ) {
        let alert = UIAlertController(title: "SubRadar", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "Confirm", style: .destructive) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    // MARK: - WKScriptMessageHandler

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let action = body["action"] as? String else {
            return
        }

        switch action {
        case "oauth":
            guard let id = body["id"] as? String,
                  let clientId = body["clientId"] as? String,
                  let scope = body["scope"] as? String else {
                return
            }
            handleGoogleOAuth(callbackId: id, clientId: clientId, scope: scope)

        case "gmailFetch":
            guard let id = body["id"] as? String,
                  let urlString = body["url"] as? String,
                  let token = body["accessToken"] as? String else {
                return
            }
            handleGmailFetch(callbackId: id, urlString: urlString, accessToken: token)

        case "shareFile":
            guard let filename = body["filename"] as? String,
                  let content = body["content"] as? String else {
                return
            }
            handleShareFile(filename: filename, content: content)

        case "openExternal":
            guard let urlString = body["url"] as? String,
                  let url = URL(string: urlString),
                  let scheme = url.scheme?.lowercased(),
                  scheme == "https" || scheme == "http" else {
                return
            }
            DispatchQueue.main.async {
                UIApplication.shared.open(url, options: [:], completionHandler: nil)
            }

        default:
            break
        }
    }

    // MARK: - Native Google OAuth via ASWebAuthenticationSession + PKCE

    private func handleGoogleOAuth(callbackId: String, clientId: String, scope: String) {
        let trimmedClientId = clientId.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedClientId.isEmpty, trimmedClientId.contains(".") else {
            rejectJS(id: callbackId, message: "Invalid Google iOS OAuth Client ID.")
            return
        }

        let callbackScheme = trimmedClientId.split(separator: ".").reversed().joined(separator: ".")
        let redirectURI = "\(callbackScheme):/oauthredirect"
        let codeVerifier = Self.generateCodeVerifier()
        let codeChallenge = Self.codeChallenge(for: codeVerifier)

        var comps = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        comps.queryItems = [
            URLQueryItem(name: "client_id", value: trimmedClientId),
            URLQueryItem(name: "redirect_uri", value: redirectURI),
            URLQueryItem(name: "response_type", value: "code"),
            URLQueryItem(name: "scope", value: scope),
            URLQueryItem(name: "code_challenge", value: codeChallenge),
            URLQueryItem(name: "code_challenge_method", value: "S256"),
            URLQueryItem(name: "prompt", value: "consent")
        ]

        guard let authURL = comps.url else {
            rejectJS(id: callbackId, message: "Could not build Google authorization URL.")
            return
        }

        let session = ASWebAuthenticationSession(url: authURL, callbackURLScheme: callbackScheme) { [weak self] callbackURL, error in
            guard let self = self else { return }
            self.authSession = nil

            if let error = error {
                self.rejectJS(id: callbackId, message: error.localizedDescription)
                return
            }

            guard let callbackURL = callbackURL,
                  let items = URLComponents(url: callbackURL, resolvingAgainstBaseURL: false)?.queryItems,
                  let code = items.first(where: { $0.name == "code" })?.value else {
                self.rejectJS(id: callbackId, message: "Google sign-in did not return an authorization code.")
                return
            }

            self.exchangeCodeForToken(
                callbackId: callbackId,
                clientId: trimmedClientId,
                code: code,
                codeVerifier: codeVerifier,
                redirectURI: redirectURI
            )
        }

        session.presentationContextProvider = self
        session.prefersEphemeralWebBrowserSession = false
        self.authSession = session
        session.start()
    }

    private func exchangeCodeForToken(
        callbackId: String,
        clientId: String,
        code: String,
        codeVerifier: String,
        redirectURI: String
    ) {
        var req = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
        req.httpMethod = "POST"
        req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")

        var bodyComps = URLComponents()
        bodyComps.queryItems = [
            URLQueryItem(name: "client_id", value: clientId),
            URLQueryItem(name: "code", value: code),
            URLQueryItem(name: "code_verifier", value: codeVerifier),
            URLQueryItem(name: "grant_type", value: "authorization_code"),
            URLQueryItem(name: "redirect_uri", value: redirectURI)
        ]
        req.httpBody = bodyComps.percentEncodedQuery?.data(using: .utf8)

        URLSession.shared.dataTask(with: req) { [weak self] data, response, error in
            guard let self = self else { return }
            if let error = error {
                self.rejectJS(id: callbackId, message: error.localizedDescription)
                return
            }
            guard let data = data,
                  let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                self.rejectJS(id: callbackId, message: "Invalid token response from Google.")
                return
            }
            if let token = json["access_token"] as? String {
                if let tokenData = try? JSONSerialization.data(withJSONObject: token, options: [.fragmentsAllowed]) {
                    self.resolveJSData(id: callbackId, jsonData: tokenData)
                } else {
                    self.rejectJS(id: callbackId, message: "Failed to encode access token.")
                }
            } else {
                let errDesc = (json["error_description"] as? String)
                    ?? (json["error"] as? String)
                    ?? "Token exchange failed. Make sure you created an iOS OAuth Client ID."
                self.rejectJS(id: callbackId, message: errDesc)
            }
        }.resume()
    }

    // MARK: - Native Gmail API Fetch Proxy

    private func handleGmailFetch(callbackId: String, urlString: String, accessToken: String) {
        guard urlString.hasPrefix("https://gmail.googleapis.com/"),
              let url = URL(string: urlString) else {
            rejectJS(id: callbackId, message: "Blocked disallowed Gmail API URL.")
            return
        }

        var req = URLRequest(url: url)
        req.setValue("Bearer \(accessToken)", forHTTPHeaderField: "Authorization")

        URLSession.shared.dataTask(with: req) { [weak self] data, response, error in
            guard let self = self else { return }
            if let error = error {
                self.rejectJS(id: callbackId, message: error.localizedDescription)
                return
            }
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            guard let data = data else {
                self.rejectJS(id: callbackId, message: "Empty response from Gmail API (\(status)).")
                return
            }
            guard (200..<300).contains(status) else {
                let snippet = String(data: data, encoding: .utf8)?.prefix(140) ?? ""
                self.rejectJS(id: callbackId, message: "Gmail API error (\(status)): \(snippet)")
                return
            }
            self.resolveJSData(id: callbackId, jsonData: data)
        }.resume()
    }

    // MARK: - Native iOS Share Sheet for .ics & JSON Exports

    private func handleShareFile(filename: String, content: String) {
        let safeName = (filename as NSString).lastPathComponent
        let fileURL = FileManager.default.temporaryDirectory.appendingPathComponent(safeName.isEmpty ? "export.txt" : safeName)
        do {
            try content.write(to: fileURL, atomically: true, encoding: .utf8)
        } catch {
            return
        }

        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            let sheet = UIActivityViewController(activityItems: [fileURL], applicationActivities: nil)
            if let pop = sheet.popoverPresentationController {
                pop.sourceView = self.view
                pop.sourceRect = CGRect(x: self.view.bounds.midX, y: self.view.bounds.midY, width: 1, height: 1)
                pop.permittedArrowDirections = []
            }
            self.present(sheet, animated: true)
        }
    }

    // MARK: - JS Callback Helpers

    private func resolveJSData(id: String, jsonData: Data) {
        let b64 = jsonData.base64EncodedString()
        let js = "window.SubRadarNative && window.SubRadarNative._resolve('\(id)', '\(b64)');"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    private func rejectJS(id: String, message: String) {
        let msgData = (try? JSONSerialization.data(withJSONObject: message, options: [.fragmentsAllowed])) ?? Data("\"Error\"".utf8)
        let b64 = msgData.base64EncodedString()
        let js = "window.SubRadarNative && window.SubRadarNative._reject('\(id)', '\(b64)');"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    // MARK: - PKCE Utilities

    private static func generateCodeVerifier() -> String {
        var bytes = [UInt8](repeating: 0, count: 32)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        return base64URLEncode(Data(bytes))
    }

    private static func codeChallenge(for verifier: String) -> String {
        let digest = SHA256.hash(data: Data(verifier.utf8))
        return base64URLEncode(Data(digest))
    }

    private static func base64URLEncode(_ data: Data) -> String {
        return data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }

    // MARK: - Injected JS Bridge

    private static let nativeBridgeJS = """
    (function() {
      const pending = new Map();
      let seq = 0;

      function decodeB64JSON(b64) {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return JSON.parse(new TextDecoder('utf-8').decode(bytes));
      }

      window.SubRadarNative = {
        platform: 'ios',
        requestGmailToken: function(clientId, scope) {
          return new Promise(function(resolve, reject) {
            const id = 'cb_' + (++seq);
            pending.set(id, { resolve: resolve, reject: reject });
            window.webkit.messageHandlers.subradar.postMessage({
              id: id,
              action: 'oauth',
              clientId: clientId,
              scope: scope
            });
          });
        },
        gmailFetch: function(url, accessToken) {
          return new Promise(function(resolve, reject) {
            const id = 'cb_' + (++seq);
            pending.set(id, { resolve: resolve, reject: reject });
            window.webkit.messageHandlers.subradar.postMessage({
              id: id,
              action: 'gmailFetch',
              url: url,
              accessToken: accessToken
            });
          });
        },
        shareFile: function(filename, content, mimeType) {
          window.webkit.messageHandlers.subradar.postMessage({
            action: 'shareFile',
            filename: filename,
            content: content,
            mimeType: mimeType || 'text/plain'
          });
        },
        openExternal: function(url) {
          window.webkit.messageHandlers.subradar.postMessage({
            action: 'openExternal',
            url: url
          });
        },
        _resolve: function(id, b64) {
          const entry = pending.get(id);
          if (!entry) return;
          pending.delete(id);
          try {
            entry.resolve(decodeB64JSON(b64));
          } catch (e) {
            entry.reject(e);
          }
        },
        _reject: function(id, b64) {
          const entry = pending.get(id);
          if (!entry) return;
          pending.delete(id);
          let msg = 'Native bridge error';
          try { msg = decodeB64JSON(b64); } catch (e) {}
          entry.reject(new Error(msg));
        }
      };
    })();
    """
}
