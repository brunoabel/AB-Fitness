import Foundation
import Capacitor
import WidgetKit

/// Ponte JS para os widgets do ecrã inicial: grava o resumo no App Group e pede ao iOS para redesenhar.
@objc(HomeWidgetsPlugin)
public final class HomeWidgetsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HomeWidgetsPlugin"
    public let jsName = "HomeWidgets"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "consumePendingWater", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "consumePendingReminders", returnType: CAPPluginReturnPromise)
    ]

    @objc func update(_ call: CAPPluginCall) {
        guard let json = call.getString("snapshot"), HomeWidgetStore.saveSnapshotJSON(json) else {
            call.resolve(["saved": false])
            return
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve(["saved": true])
    }

    @objc func consumePendingWater(_ call: CAPPluginCall) {
        guard let pending = HomeWidgetStore.consumePendingWater() else {
            call.resolve(["ml": 0])
            return
        }
        call.resolve(["ml": pending.ml, "dayKey": pending.dayKey])
    }

    @objc func consumePendingReminders(_ call: CAPPluginCall) {
        call.resolve(["ops": HomeWidgetStore.consumePendingReminders()])
    }
}
