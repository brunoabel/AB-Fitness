import Foundation
import CoreLocation
import Capacitor

private final class LocationCoordinator: NSObject, CLLocationManagerDelegate {
    private var manager: CLLocationManager?
    private var isTracking = false
    private var pendingPermCall: CAPPluginCall?
    private var pendingPositionCall: CAPPluginCall?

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
                if let previous = self.pendingPermCall {
                    previous.resolve(Self.permissionPayload(for: mgr))
                }
                self.pendingPermCall = call
                mgr.requestWhenInUseAuthorization()
            case .authorizedWhenInUse:
                if background {
                    mgr.requestAlwaysAuthorization()
                }
                call.resolve(Self.permissionPayload(for: mgr))
            case .authorizedAlways, .denied, .restricted:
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

            if status == .notDetermined {
                mgr.requestWhenInUseAuthorization()
            }

            if let previous = self.pendingPositionCall {
                previous.reject("Pedido de localização substituído.", "3")
            }
            self.pendingPositionCall = call
            mgr.requestLocation()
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
            } else if status == .authorizedWhenInUse {
                mgr.requestAlwaysAuthorization()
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
        guard manager.authorizationStatus != .notDetermined else { return }
        if let call = pendingPermCall {
            pendingPermCall = nil
            call.resolve(Self.permissionPayload(for: manager))
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let latest = locations.last, latest.horizontalAccuracy >= 0 else { return }
        let payload = Self.locationPayload(for: latest)

        if let call = pendingPositionCall {
            pendingPositionCall = nil
            call.resolve(payload)
        }

        if isTracking {
            for loc in locations where loc.horizontalAccuracy >= 0 {
                onLocation?(Self.locationPayload(for: loc))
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
        CAPPluginMethod(name: "stopTracking", returnType: CAPPluginReturnPromise)
    ]

    private let coordinator = LocationCoordinator()

    public override func load() {
        super.load()
        coordinator.onLocation = { [weak self] data in
            guard let self else { return }
            // Sem ouvinte JS (a webview recarregou ou o processo web morreu): para o GPS em vez de gastar bateria em segundo plano
            if !self.hasListeners("location") {
                self.coordinator.haltTracking()
                return
            }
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
        coordinator.stopTracking(call)
    }
}
