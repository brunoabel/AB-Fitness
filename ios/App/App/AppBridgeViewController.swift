import UIKit
import Capacitor

final class AppBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(CoachSpeechPlugin())
        bridge?.registerPluginInstance(RestLiveActivityPlugin())
        bridge?.registerPluginInstance(AppleHealthPlugin())
        bridge?.registerPluginInstance(BackgroundLocationPlugin())
        bridge?.registerPluginInstance(ScreenAwakePlugin())
        bridge?.registerPluginInstance(SocialAuthPlugin())
        bridge?.registerPluginInstance(HomeWidgetsPlugin())
    }
}

/// Mantém o ecrã ligado durante o treino e a corrida (UIApplication.isIdleTimerDisabled).
/// A Screen Wake Lock API do WKWebView não é fiável em todas as versões do iOS.
@objc(ScreenAwakePlugin)
public final class ScreenAwakePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ScreenAwakePlugin"
    public let jsName = "ScreenAwake"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setKeepAwake", returnType: CAPPluginReturnPromise)
    ]

    @objc func setKeepAwake(_ call: CAPPluginCall) {
        let enabled = call.getBool("enabled") ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = enabled
            call.resolve(["enabled": enabled])
        }
    }
}
