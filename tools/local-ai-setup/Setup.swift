import SwiftUI
import Darwin

@MainActor final class Wizard: ObservableObject {
    @Published var state: SetupState = .checking
    @Published var message = ""
    private let api = LocalOllama()
    private var running = false
    private var freshDownloadOpened = false

    func perform(_ action: @escaping () async throws -> Void) {
        guard !running else { return }
        running = true
        Task {
            defer { running = false }
            do {
                try await action()
                state = try await api.inspect()
                if state != .missingOllama { freshDownloadOpened = false }
                if state == .missingOllama && freshDownloadOpened {
                    message = tr("Open the downloaded Ollama.dmg, drag Ollama to Applications, then click Check again.",
                                 "Откройте скачанный Ollama.dmg, перенесите Ollama в «Программы» и нажмите «Проверить ещё раз».")
                }
            } catch {
                state = .failed
                message = error.localizedDescription
            }
        }
    }
    func check() { perform { self.state = .checking; self.message = "" } }
    func advance() {
        let choice = state
        perform {
            // Derive the available action again, including after a long-open window.
            guard try await self.api.inspect() == choice else { return }
            self.message = ""
            switch choice {
            case .missingOllama:
                guard NSWorkspace.shared.open(URL(string: "https://ollama.com/download/Ollama.dmg")!) else {
                    throw SetupFailure(tr("Could not open the official Ollama download.", "Не удалось открыть загрузку Ollama."))
                }
                self.freshDownloadOpened = true
            case .stopped:
                self.state = .working
                self.message = tr("Starting Ollama…", "Запускаем Ollama…")
                let installed = Installation()
                if let app = installed.application {
                    let config = NSWorkspace.OpenConfiguration()
                    config.activates = false
                    _ = try await NSWorkspace.shared.openApplication(at: app, configuration: config)
                } else if let cli = installed.cli {
                    let process = Process()
                    process.executableURL = cli
                    process.arguments = ["serve"]
                    var env = ProcessInfo.processInfo.environment
                    env["OLLAMA_HOST"] = "127.0.0.1:11434"
                    process.environment = env
                    process.standardOutput = FileHandle.nullDevice
                    process.standardError = FileHandle.nullDevice
                    try process.run()
                }
                for _ in 0..<20 {
                    try await Task.sleep(nanoseconds: 500_000_000)
                    if try await self.api.inspect() != .stopped { return }
                }
                throw SetupFailure(tr("Ollama has not started yet. Open it and check again.", "Ollama ещё не запустилась. Откройте её и повторите проверку."))
            case .missingModel:
                self.state = .working
                self.message = tr("Connecting to the model library…", "Подключаемся к каталогу моделей…")
                try await self.api.download { self.message = $0 }
            default: break
            }
        }
    }
}

struct SetupView: View {
    @StateObject private var wizard = Wizard()
    @Environment(\.scenePhase) private var phase
    var body: some View {
        let state = wizard.state
        let busy = state == .working || state == .checking
        let serving = state == .ready || state == .missingModel
        VStack(alignment: .leading, spacing: 16) {
            Label("Glass · Local AI", systemImage: "desktopcomputer").font(.title.bold())
            Text(tr("Set up private meeting summaries and Ask on this Mac.", "Настройте локальные конспекты встреч и ответы Ask на этом Mac."))
            Divider()
            LabeledContent("Ollama") {
                Text(serving ? tr("Running", "Запущена") : state == .stopped ? tr("Installed · stopped", "Установлена · остановлена") : state == .missingOllama ? tr("Not installed", "Не установлена") : "—")
            }
            LabeledContent("Gemma 4 E4B") {
                Text(state == .ready ? tr("Installed", "Установлена") : state == .missingModel ? tr("Not installed", "Не установлена") : "—")
            }
            Divider()
            Group {
                switch state {
                case .ready: Text(tr("Everything is ready. In Glass settings, select gemma4:e4b under Summary Model and Ask Model.", "Всё готово. В настройках Glass выберите gemma4:e4b для конспектов и для Ask."))
                case .missingOllama: Text(wizard.message.isEmpty ? tr("Download the official Ollama installer, then return here to check for Gemma.", "Скачайте официальный установщик Ollama. После установки вернитесь сюда, чтобы проверить Gemma.") : wizard.message)
                case .stopped: Text(tr("Start your installed copy of Ollama to check which models are available.", "Запустите установленную Ollama, чтобы проверить список моделей."))
                case .missingModel: Text(tr("Gemma will use about 6.6–9.5 GB. Download it once to use it offline in Glass.", "Для Gemma понадобится около 6,6–9,5 ГБ. Достаточно скачать её один раз, чтобы использовать в Glass без интернета."))
                case .failed, .working: Text(wizard.message)
                case .checking: Text(tr("Checking this Mac…", "Проверяем этот Mac…"))
                }
            }.foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
            HStack {
                if busy { ProgressView().controlSize(.small) }
                Spacer()
                if !busy {
                    Button(tr("Check again", "Проверить ещё раз")) { wizard.check() }
                    switch state {
                    case .missingOllama: Button(tr("Download Ollama", "Скачать Ollama")) { wizard.advance() }.keyboardShortcut(.defaultAction)
                    case .stopped: Button(tr("Start Ollama", "Запустить Ollama")) { wizard.advance() }.keyboardShortcut(.defaultAction)
                    case .missingModel: Button(tr("Download Gemma", "Скачать Gemma")) { wizard.advance() }.keyboardShortcut(.defaultAction)
                    case .ready: Button(tr("Done", "Готово")) { NSApp.terminate(nil) }.keyboardShortcut(.defaultAction)
                    default: EmptyView()
                    }
                }
            }
        }.padding(26).frame(width: 500).onAppear { wizard.check() }
            .onChange(of: phase) { _, value in if value == .active { wizard.check() } }
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) { NSApp.activate(ignoringOtherApps: true) }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

struct SetupApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    var body: some Scene {
        Window("Glass Local AI Setup", id: "setup") { SetupView() }.windowResizability(.contentSize)
    }
}

@main enum Entry {
    @MainActor static func main() {
        if CommandLine.arguments.contains("--status") {
            Task {
                do { let state = try await LocalOllama().inspect(); print(state.rawValue); exit(0) }
                catch { fputs(error.localizedDescription + "\n", stderr); exit(1) }
            }
            dispatchMain()
        } else { SetupApp.main() }
    }
}
