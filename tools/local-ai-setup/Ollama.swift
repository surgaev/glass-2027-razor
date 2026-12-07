import AppKit

let modelName = "gemma4:e4b"
let isRussian = (Locale.preferredLanguages.first ?? "en").hasPrefix("ru")
func tr(_ english: String, _ russian: String) -> String { isRussian ? russian : english }

enum SetupState: String {
    case checking, missingOllama, stopped, missingModel, ready, working, failed
}

struct SetupFailure: LocalizedError {
    let errorDescription: String?
    init(_ message: String) { errorDescription = message }
}

final class LoopbackOnly: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) { completionHandler(nil) }
}

struct Installation {
    let application: URL?
    let cli: URL?
    init() {
        let home = FileManager.default.homeDirectoryForCurrentUser
        let paths = [URL(fileURLWithPath: "/Applications/Ollama.app"),
                     home.appendingPathComponent("Applications/Ollama.app"),
                     NSWorkspace.shared.urlForApplication(withBundleIdentifier: "com.electron.ollama")].compactMap { $0 }
        application = paths.first { Bundle(url: $0)?.bundleIdentifier == "com.electron.ollama" }
        let binaries = [application?.appendingPathComponent("Contents/Resources/ollama"),
                        URL(fileURLWithPath: "/opt/homebrew/bin/ollama"),
                        URL(fileURLWithPath: "/usr/local/bin/ollama")].compactMap { $0 }
        cli = binaries.first { FileManager.default.isExecutableFile(atPath: $0.path) }
    }
}

final class LocalOllama {
    private let root = URL(string: "http://127.0.0.1:11434/api/")!
    private let session: URLSession
    private let hasInstallation: () -> Bool

    init(configuration cfg: URLSessionConfiguration = .ephemeral, hasInstallation: @escaping () -> Bool = {
        let local = Installation()
        return local.application != nil || local.cli != nil
    }) {
        self.hasInstallation = hasInstallation
        cfg.connectionProxyDictionary = [:]
        cfg.timeoutIntervalForResource = 8 * 3600
        session = URLSession(configuration: cfg, delegate: LoopbackOnly(), delegateQueue: nil)
    }

    private struct Tags: Decodable {
        struct Model: Decodable { let name: String }
        let models: [Model]
    }

    private func validate(_ response: URLResponse) throws {
        guard let http = response as? HTTPURLResponse, http.statusCode == 200 else {
            throw SetupFailure(tr("The local Ollama service returned an unexpected response. Check it and try again.",
                                  "Локальный сервис Ollama вернул неожиданный ответ. Проверьте его и повторите попытку."))
        }
    }

    func inspect() async throws -> SetupState {
        let request = URLRequest(url: root.appendingPathComponent("tags"), timeoutInterval: 5)
        do {
            let (data, response) = try await session.data(for: request)
            try validate(response)
            let tags = try JSONDecoder().decode(Tags.self, from: data)
            return tags.models.contains { $0.name == modelName } ? .ready : .missingModel
        } catch let error as URLError where error.code == .cannotConnectToHost {
            return hasInstallation() ? .stopped : .missingOllama
        }
    }

    func download(report: @escaping @MainActor (String) -> Void) async throws {
        // Recheck before POST in case Ollama or another installer just finished a pull.
        let state = try await inspect()
        if state == .ready { return }
        guard state == .missingModel else {
            throw SetupFailure(tr("Start Ollama before downloading Gemma.", "Сначала запустите Ollama."))
        }
        var request = URLRequest(url: root.appendingPathComponent("pull"), timeoutInterval: 180)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(["model": modelName]) // streaming is the default
        let (bytes, response) = try await session.bytes(for: request)
        try validate(response)
        struct Update: Decodable { let status: String?; let completed: Int64?; let total: Int64?; let error: String? }
        var finished = false
        var lastMessage = ""
        for try await line in bytes.lines where !line.isEmpty {
            let update = try JSONDecoder().decode(Update.self, from: Data(line.utf8))
            if let error = update.error { throw SetupFailure(error) }
            if update.status == "success" { finished = true }
            var message = tr("Preparing model files…", "Подготавливаем файлы модели…")
            if let n = update.completed, let total = update.total, total > 0 {
                message = tr("Downloading model file", "Скачивается файл модели") + " · " + String(Int(100 * Double(n) / Double(total))) + "%"
            }
            if message != lastMessage { await report(message); lastMessage = message }
        }
        guard finished, try await inspect() == .ready else {
            throw SetupFailure(tr("The download did not finish. Check your connection and try again.",
                                  "Загрузка не завершилась. Проверьте подключение и повторите попытку."))
        }
    }
}
