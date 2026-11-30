import UIKit
import Capacitor

final class AppBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(CoachSpeechPlugin())
        bridge?.registerPluginInstance(RestLiveActivityPlugin())
        bridge?.registerPluginInstance(AppleHealthPlugin())
        bridge?.registerPluginInstance(BackgroundLocationPlugin())
    }
}
