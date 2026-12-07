// Build this file with Ollama.swift instead of Setup.swift. Uses no real service or models.
import Foundation

private final class Fixture: URLProtocol {
    static var installed = false
    static var unavailable: URLError.Code?
    static var finishPull = true
    static var pulls = 0
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        if let code = Fixture.unavailable {
            client?.urlProtocol(self, didFailWithError: URLError(code)); return
        }
        let url = request.url!
        precondition(url.host == "127.0.0.1")
        let data: String
        switch (request.httpMethod, url.path) {
        case ("GET", "/api/tags"):
            data = Fixture.installed ? #"{"models":[{"name":"gemma4:e4b"}]}"# : #"{"models":[{"name":"gemma4:12b"}]}"#
        case ("POST", "/api/pull"):
            Fixture.pulls += 1
            data = Fixture.finishPull ? "{\"status\":\"success\"}\n" : "{\"status\":\"pulling layers\"}\n"
            Fixture.installed = Fixture.finishPull
        default: fatalError("Unexpected request")
        }
        client?.urlProtocol(self, didReceive: HTTPURLResponse(url: url,statusCode: 200,httpVersion: nil,headerFields: nil)!, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(data.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}

@main struct Check {
    static func main() async throws {
        let cfg = URLSessionConfiguration.ephemeral
        cfg.protocolClasses = [Fixture.self]
        var hasInstall = false
        let api = LocalOllama(configuration: cfg, hasInstallation: { hasInstall })
        func expect(_ expected: SetupState) async throws {
            let actual = try await api.inspect()
            precondition(actual == expected)
        }
        Fixture.unavailable = .cannotConnectToHost
        try await expect(.missingOllama)
        hasInstall = true
        try await expect(.stopped)
        Fixture.unavailable = .timedOut
        do { _ = try await api.inspect(); fatalError("Mistook an unavailable service for a missing install") }
        catch is URLError {}
        Fixture.unavailable = nil
        try await expect(.missingModel)
        Fixture.finishPull = false
        do { try await api.download { _ in }; fatalError("Accepted incomplete download") }
        catch is SetupFailure {}
        Fixture.finishPull = true
        try await api.download { _ in }
        try await expect(.ready)
        let count = Fixture.pulls
        try await api.download { _ in }
        precondition(count == 2 && Fixture.pulls == count)
        print("Passed: no Ollama, stopped, network error, other tag installed, interrupted pull, successful pull, no duplicate pull")
    }
}
