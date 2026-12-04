import Foundation
import CoreLocation
import Capacitor

private final class LocationCoordinator: NSObject, CLLocationManagerDelegate {
    private var manager: CLLocationManager?
    private var isTracking = false
    private var pendingPermCalls: [CAPPluginCall] = []
    private var pendingPositionCall: CAPPluginCall?
    private var awaitingAuthForPosition = false

    // Buffer da corrida em disco: se o iOS suspender ou matar a webview com o ecrã bloqueado, os pontos ficam aqui
    // e o JS recupera-os ao voltar (getBufferedLocations). Sobrevive também à morte do processo da app.
    private var buffer: [[String: Any]] = []
    private let bufferLimit = 40_000
    private var bufferGeneration = 0
    private let bufferQueue = DispatchQueue(label: "app.abfitness.gps-buffer")
    private lazy var bufferURL: URL = {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        return base.appendingPathComponent("run-gps-buffer.jsonl")
    }()

    var onLocation: (([String: Any]) -> Void)?
    var onError: ((Int, String) -> Void)?

    private func ensureManager() -> CLLocationManager {
        if let manager { return manager }
        let created = CLLocationManager()
        created.delegate = self
        created.desiredAccuracy = kCLLocationAccuracyBest
        created.activityType = .fitness
        created.distanceFilter = 3
        created.pausesLocationUpdatesAutomatically = false
        created.showsBackgroundLocationIndicator = true
        self.manager = created
        return created
    }

    func loadBuffer() {
        let url = bufferURL
        let generation = bufferGeneration
        bufferQueue.async { [weak self] in
            guard let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .utf8) else { return }
            let restored: [[String: Any]] = text.split(separator: "\n").compactMap { line in
                guard let lineData = line.data(using: .utf8) else { return nil }
                return (try? JSONSerialization.jsonObject(with: lineData)) as? [String: Any]
            }
            DispatchQueue.main.async {
                // Uma corrida nova (clearBuffer) entretanto já começou: não repor os pontos da anterior
                guard let self, self.bufferGeneration == generation, self.buffer.isEmpty else { return }
                self.buffer = Array(restored.suffix(self.bufferLimit))
            }
        }
    }

    private func appendToBuffer(_ payload: [String: Any]) {
        buffer.append(payload)
        let url = bufferURL
        if buffer.count > bufferLimit {
            buffer.removeFirst(buffer.count - bufferLimit)
            let snapshot = buffer
            bufferQueue.async { Self.writeBuffer(snapshot, to: url) }
            return
        }
        guard let lineData = try? JSONSerialization.data(withJSONObject: payload) else { return }
        bufferQueue.async {
            var chunk = lineData
            chunk.append(0x0A)
            if let handle = try? FileHandle(forWritingTo: url) {
                defer { try? handle.close() }
                _ = try? handle.seekToEnd()
                try? handle.write(contentsOf: chunk)
            } else {
                try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
                try? chunk.write(to: url, options: .atomic)
            }
        }
    }

    private static func writeBuffer(_ points: [[String: Any]], to url: URL) {
        var out = Data()
        for point in points {
            guard let lineData = try? JSONSerialization.data(withJSONObject: point) else { continue }
            out.append(lineData)
            out.append(0x0A)
        }
        try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? out.write(to: url, options: .atomic)
    }

    func clearBuffer() {
        bufferGeneration += 1
        buffer.removeAll()
        let url = bufferURL
        bufferQueue.async { try? FileManager.default.removeItem(at: url) }
    }

    func getBufferedLocations(_ call: CAPPluginCall) {
        let since = call.getDouble("since") ?? 0
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            let points = self.buffer.filter { (($0["timestamp"] as? NSNumber)?.doubleValue ?? 0) > since }
            call.resolve(["locations": points, "tracking": self.isTracking])
        }
    }

    func clearBuffer(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.clearBuffer()
            call.resolve()
        }
    }

    func checkPermissions(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            let mgr = self.ensureManager()
            call.resolve(Self.permissionPayload(for: mgr))
        }
    }

    func requestPermissions(background: Bool, call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            let mgr = self.ensureManager()
            let status = mgr.authorizationStatus

            switch status {
            case .notDetermined:
                let shouldRequest = self.pendingPermCalls.isEmpty
                self.pendingPermCalls.append(call)
                if shouldRequest {
                    mgr.requestWhenInUseAuthorization()
                }
            case .authorizedWhenInUse, .authorizedAlways:
                if mgr.accuracyAuthorization == .reducedAccuracy {
                    mgr.requestTemporaryFullAccuracyAuthorization(withPurposeKey: "RunTracking") { _ in
                        DispatchQueue.main.async {
                            call.resolve(Self.permissionPayload(for: mgr))
                        }
                    }
                } else {
                    call.resolve(Self.permissionPayload(for: mgr))
                }
            case .denied, .restricted:
                call.resolve(Self.permissionPayload(for: mgr))
            @unknown default:
                call.resolve(Self.permissionPayload(for: mgr))
            }
        }
    }

    func getCurrentPosition(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            let mgr = self.ensureManager()
            let status = mgr.authorizationStatus

            if status == .denied || status == .restricted {
                call.reject("Permissão de localização negada.", "1")
                return
            }

            if let previous = self.pendingPositionCall {
                previous.reject("Pedido de localização substituído.", "3")
            }
            self.pendingPositionCall = call

            if status == .notDetermined {
                self.awaitingAuthForPosition = true
                mgr.requestWhenInUseAuthorization()
                return
            }

            if mgr.accuracyAuthorization == .reducedAccuracy {
                mgr.requestTemporaryFullAccuracyAuthorization(withPurposeKey: "RunTracking") { _ in
                    DispatchQueue.main.async {
                        guard self.pendingPositionCall != nil else { return }
                        mgr.requestLocation()
                    }
                }
            } else {
                mgr.requestLocation()
            }
        }
    }

    func startTracking(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            let mgr = self.ensureManager()
            let status = mgr.authorizationStatus

            if status == .denied || status == .restricted {
                call.reject("Permissão de localização negada.", "1")
                return
            }

            if status == .notDetermined {
                mgr.requestWhenInUseAuthorization()
            } else if mgr.accuracyAuthorization == .reducedAccuracy {
                mgr.requestTemporaryFullAccuracyAuthorization(withPurposeKey: "RunTracking")
            }

            if call.getBool("resetBuffer") == true {
                self.clearBuffer()
            }
            self.isTracking = true
            mgr.allowsBackgroundLocationUpdates = true
            mgr.startUpdatingLocation()
            call.resolve(["tracking": true])
        }
    }

    func haltTracking() {
        DispatchQueue.main.async { [weak self] in
            guard let self, self.isTracking else { return }
            self.isTracking = false
            if let mgr = self.manager {
                mgr.stopUpdatingLocation()
                mgr.allowsBackgroundLocationUpdates = false
            }
        }
    }

    func stopTracking(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.isTracking = false
            if let mgr = self.manager {
                mgr.stopUpdatingLocation()
                mgr.allowsBackgroundLocationUpdates = false
            }
            call.resolve(["tracking": false])
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        let status = manager.authorizationStatus
        guard status != .notDetermined else { return }

        let granted = status == .authorizedWhenInUse || status == .authorizedAlways

        if !pendingPermCalls.isEmpty {
            let calls = pendingPermCalls
            pendingPermCalls.removeAll()
            if granted && manager.accuracyAuthorization == .reducedAccuracy {
                manager.requestTemporaryFullAccuracyAuthorization(withPurposeKey: "RunTracking") { _ in
                    DispatchQueue.main.async {
                        let payload = Self.permissionPayload(for: manager)
                        for c in calls { c.resolve(payload) }
                    }
                }
            } else {
                let payload = Self.permissionPayload(for: manager)
                for c in calls { c.resolve(payload) }
            }
        }

        if awaitingAuthForPosition {
            awaitingAuthForPosition = false
            if let posCall = pendingPositionCall {
                if granted {
                    if manager.accuracyAuthorization == .reducedAccuracy {
                        manager.requestTemporaryFullAccuracyAuthorization(withPurposeKey: "RunTracking") { _ in
                            DispatchQueue.main.async {
                                guard self.pendingPositionCall != nil else { return }
                                manager.requestLocation()
                            }
                        }
                    } else {
                        manager.requestLocation()
                    }
                } else {
                    pendingPositionCall = nil
                    posCall.reject("Permissão de localização negada.", "1")
                }
            }
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        let fresh = locations.filter { $0.horizontalAccuracy >= 0 && -$0.timestamp.timeIntervalSinceNow <= 10.0 }
        guard !fresh.isEmpty, let latest = fresh.last else { return }
        let payload = Self.locationPayload(for: latest)

        if let call = pendingPositionCall {
            pendingPositionCall = nil
            call.resolve(payload)
        }

        if isTracking {
            for loc in fresh {
                let point = Self.locationPayload(for: loc)
                appendToBuffer(point)
                onLocation?(point)
            }
        }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        let nsError = error as NSError
        let mappedCode: Int
        let message: String

        if nsError.domain == kCLErrorDomain {
            switch CLError.Code(rawValue: nsError.code) {
            case .denied:
                mappedCode = 1
                message = "Permissão de localização negada."
            case .network, .locationUnknown:
                mappedCode = 2
                message = "Sinal de GPS indisponível."
            default:
                mappedCode = 3
                message = "Tempo limite ao obter localização."
            }
        } else {
            mappedCode = 2
            message = error.localizedDescription
        }

        if let call = pendingPositionCall {
            pendingPositionCall = nil
            call.reject(message, String(mappedCode))
        }

        if isTracking {
            onError?(mappedCode, message)
        }
    }

    private static func permissionPayload(for manager: CLLocationManager) -> [String: Any] {
        let state: String
        let always: Bool

        switch manager.authorizationStatus {
        case .authorizedAlways:
            state = "granted"
            always = true
        case .authorizedWhenInUse:
            state = "granted"
            always = false
        case .denied, .restricted:
            state = "denied"
            always = false
        case .notDetermined:
            state = "prompt"
            always = false
        @unknown default:
            state = "prompt"
            always = false
        }

        let accurate = manager.accuracyAuthorization == .fullAccuracy
        return [
            "state": state,
            "always": always,
            "accurate": accurate
        ]
    }

    private static func locationPayload(for location: CLLocation) -> [String: Any] {
        var payload: [String: Any] = [
            "latitude": location.coordinate.latitude,
            "longitude": location.coordinate.longitude,
            "accuracy": location.horizontalAccuracy,
            "altitude": location.altitude,
            "timestamp": Int(location.timestamp.timeIntervalSince1970 * 1000.0)
        ]
        if location.speed >= 0 {
            payload["speed"] = location.speed
        }
        return payload
    }
}

@objc(BackgroundLocationPlugin)
public final class BackgroundLocationPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BackgroundLocationPlugin"
    public let jsName = "BackgroundLocation"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "checkPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getCurrentPosition", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startTracking", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopTracking", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getBufferedLocations", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearBuffer", returnType: CAPPluginReturnPromise)
    ]

    private let coordinator = LocationCoordinator()
    private var orphanSince: Date?
    // Sem ouvinte JS (a webview recarregou ou o processo web morreu) a corrida continua a gravar no buffer;
    // passado este tempo sem ninguém voltar à app, o GPS para para não gastar a bateria
    private let orphanLimit: TimeInterval = 4 * 60 * 60

    public override func load() {
        super.load()
        coordinator.loadBuffer()
        coordinator.onLocation = { [weak self] data in
            guard let self else { return }
            if !self.hasListeners("location") {
                let since = self.orphanSince ?? Date()
                self.orphanSince = since
                if Date().timeIntervalSince(since) > self.orphanLimit {
                    self.orphanSince = nil
                    self.coordinator.haltTracking()
                }
                return
            }
            self.orphanSince = nil
            self.notifyListeners("location", data: data)
        }
        coordinator.onError = { [weak self] code, message in
            self?.notifyListeners("locationError", data: ["code": code, "message": message])
        }
    }

    @objc public override func checkPermissions(_ call: CAPPluginCall) {
        coordinator.checkPermissions(call)
    }

    @objc public override func requestPermissions(_ call: CAPPluginCall) {
        let background = call.getBool("background") ?? true
        coordinator.requestPermissions(background: background, call: call)
    }

    @objc public func getCurrentPosition(_ call: CAPPluginCall) {
        coordinator.getCurrentPosition(call)
    }

    @objc public func startTracking(_ call: CAPPluginCall) {
        coordinator.startTracking(call)
    }

    @objc public func stopTracking(_ call: CAPPluginCall) {
        orphanSince = nil
        coordinator.stopTracking(call)
    }

    @objc public func getBufferedLocations(_ call: CAPPluginCall) {
        coordinator.getBufferedLocations(call)
    }

    @objc public func clearBuffer(_ call: CAPPluginCall) {
        coordinator.clearBuffer(call)
    }
}
