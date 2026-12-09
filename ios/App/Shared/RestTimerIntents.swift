import Foundation
import UserNotifications

#if canImport(ActivityKit)
import ActivityKit

public extension Notification.Name {
    static let abRestTimerAction = Notification.Name("ABRestTimerActionNotification")
}

/// Guarda a última ação disparada no ecrã bloqueado caso a WebView ainda esteja a acordar.
public final class RestPendingActionStore: @unchecked Sendable {
    public static let shared = RestPendingActionStore()
    private let lock = NSLock()
    private var latest: [String: Any]?

    private init() {}

    public func store(_ payload: [String: Any]) {
        lock.lock()
        latest = payload
        lock.unlock()
    }

    public func consume() -> [String: Any]? {
        lock.lock()
        let out = latest
        latest = nil
        lock.unlock()
        return out
    }
}

#if canImport(AppIntents)
import AppIntents

@available(iOS 17.0, *)
public struct AddRestTimeIntent: LiveActivityIntent {
    public static var title: LocalizedStringResource = "Adicionar 15 segundos ao descanso"
    public static var description = IntentDescription("Soma 15 segundos ao descanso ativo na Live Activity.")

    public init() {}

    public func perform() async throws -> some IntentResult {
        let activities = Activity<RestTimerAttributes>.activities
        guard let current = activities.first(where: { $0.activityState == .active || $0.activityState == .stale }) else {
            return .result()
        }

        let prevState = current.content.state
        let actionId = UUID().uuidString

        if let paused = prevState.pausedRemainingSeconds {
            let nextPaused = max(1, paused + 15)
            let nextTotal = max(nextPaused, prevState.totalSeconds + 15)
            let newEnd = Date().addingTimeInterval(TimeInterval(nextPaused))
            let newStart = newEnd.addingTimeInterval(-TimeInterval(nextTotal))
            let nextState = RestTimerAttributes.ContentState(
                startDate: newStart,
                endDate: newEnd,
                totalSeconds: nextTotal,
                pausedRemainingSeconds: nextPaused,
                exerciseName: prevState.exerciseName,
                nextSetInfo: prevState.nextSetInfo,
                nextSetShort: prevState.nextSetShort
            )
            await current.update(ActivityContent(state: nextState, staleDate: Date().addingTimeInterval(3600)))

            let payload: [String: Any] = [
                "action": "add15",
                "actionId": actionId,
                "totalSeconds": nextTotal,
                "pausedRemainingSeconds": nextPaused
            ]
            RestPendingActionStore.shared.store(payload)
            NotificationCenter.default.post(name: .abRestTimerAction, object: nil, userInfo: payload)
        } else {
            let baseEnd = max(Date(), prevState.endDate)
            let newEnd = baseEnd.addingTimeInterval(15)
            let remaining = max(1, Int(ceil(newEnd.timeIntervalSinceNow)))
            let nextTotal = max(remaining, prevState.totalSeconds + 15)
            let newStart = newEnd.addingTimeInterval(-TimeInterval(nextTotal))
            let nextState = RestTimerAttributes.ContentState(
                startDate: newStart,
                endDate: newEnd,
                totalSeconds: nextTotal,
                pausedRemainingSeconds: nil,
                exerciseName: prevState.exerciseName,
                nextSetInfo: prevState.nextSetInfo,
                nextSetShort: prevState.nextSetShort
            )
            await current.update(ActivityContent(state: nextState, staleDate: newEnd))

            let center = UNUserNotificationCenter.current()
            center.removePendingNotificationRequests(withIdentifiers: ["1001"])
            let settings = await center.notificationSettings()
            if settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional {
                let content = UNMutableNotificationContent()
                content.title = ABText.t("Descanso concluído", "Descanso concluído", "Rest complete")
                content.body = !nextState.nextSetInfo.isEmpty
                    ? nextState.nextSetInfo
                    : (!nextState.exerciseName.isEmpty ? ABText.t("Próxima série: \(nextState.exerciseName)", "Próxima série: \(nextState.exerciseName)", "Next set: \(nextState.exerciseName)") : ABText.t("Hora da próxima série.", "Hora da próxima série.", "Time for your next set."))
                content.sound = .default
                let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, newEnd.timeIntervalSinceNow), repeats: false)
                let request = UNNotificationRequest(identifier: "1001", content: content, trigger: trigger)
                try? await center.add(request)
            }

            let payload: [String: Any] = [
                "action": "add15",
                "actionId": actionId,
                "endAt": round(newEnd.timeIntervalSince1970 * 1000.0),
                "totalSeconds": nextTotal
            ]
            RestPendingActionStore.shared.store(payload)
            NotificationCenter.default.post(name: .abRestTimerAction, object: nil, userInfo: payload)
        }

        return .result()
    }
}

@available(iOS 17.0, *)
public struct SkipRestIntent: LiveActivityIntent {
    public static var title: LocalizedStringResource = "Saltar descanso"
    public static var description = IntentDescription("Termina de imediato o cronómetro de descanso.")

    public init() {}

    public func perform() async throws -> some IntentResult {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["1001"])
        for activity in Activity<RestTimerAttributes>.activities where activity.activityState == .active || activity.activityState == .stale {
            await activity.end(nil, dismissalPolicy: .immediate)
        }
        let payload: [String: Any] = [
            "action": "skip",
            "actionId": UUID().uuidString
        ]
        RestPendingActionStore.shared.store(payload)
        NotificationCenter.default.post(name: .abRestTimerAction, object: nil, userInfo: payload)
        return .result()
    }
}
#endif
#endif
