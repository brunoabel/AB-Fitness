import Foundation
import Capacitor

#if canImport(ActivityKit)
import ActivityKit

@available(iOS 16.2, *)
private actor RestLiveActivityCoordinator {
    private var lastTask: Task<Void, Never>?

    private func enqueue<T: Sendable>(_ op: @escaping () async -> T) async -> T {
        let previous = lastTask
        let current = Task<T, Never> {
            _ = await previous?.value
            return await op()
        }
        lastTask = Task {
            _ = await current.value
        }
        return await current.value
    }

    func isSupported() -> Bool {
        ActivityAuthorizationInfo().areActivitiesEnabled
    }

    func startOrUpdate(
        endAtMs: Double?,
        totalSeconds: Int,
        pausedRemainingSeconds: Int?,
        exerciseName: String,
        nextSetInfo: String,
        nextSetShort: String
    ) async -> Bool {
        await enqueue {
            await self.startOrUpdateInternal(
                endAtMs: endAtMs,
                totalSeconds: totalSeconds,
                pausedRemainingSeconds: pausedRemainingSeconds,
                exerciseName: exerciseName,
                nextSetInfo: nextSetInfo,
                nextSetShort: nextSetShort
            )
        }
    }

    private func startOrUpdateInternal(
        endAtMs: Double?,
        totalSeconds: Int,
        pausedRemainingSeconds: Int?,
        exerciseName: String,
        nextSetInfo: String,
        nextSetShort: String
    ) async -> Bool {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            return false
        }

        let safeTotal = max(1, totalSeconds)
        let startDate: Date
        let endDate: Date
        let staleDate: Date

        if let paused = pausedRemainingSeconds {
            let clampedPaused = max(1, paused)
            endDate = Date().addingTimeInterval(TimeInterval(clampedPaused))
            startDate = endDate.addingTimeInterval(-TimeInterval(max(safeTotal, clampedPaused)))
            staleDate = Date().addingTimeInterval(3600)
        } else {
            guard let endAtMs else {
                await endInternal(immediate: true)
                return false
            }
            endDate = Date(timeIntervalSince1970: endAtMs / 1000.0)
            guard endDate > Date() else {
                await endInternal(immediate: true)
                return false
            }
            let remaining = max(1, Int(ceil(endDate.timeIntervalSinceNow)))
            startDate = endDate.addingTimeInterval(-TimeInterval(max(safeTotal, remaining)))
            // Fica obsoleta no fim do descanso: o widget mostra "concluído" mesmo com a app suspensa
            staleDate = endDate
        }

        let state = RestTimerAttributes.ContentState(
            startDate: startDate,
            endDate: endDate,
            totalSeconds: safeTotal,
            pausedRemainingSeconds: pausedRemainingSeconds.map { max(1, $0) },
            exerciseName: exerciseName,
            nextSetInfo: nextSetInfo,
            nextSetShort: nextSetShort
        )
        let content = ActivityContent(state: state, staleDate: staleDate)

        let all = Activity<RestTimerAttributes>.activities
        for stale in all where stale.activityState == .stale {
            await stale.end(nil, dismissalPolicy: .immediate)
        }
        let active = all.filter { $0.activityState == .active }
        if let current = active.first {
            await current.update(content)
            for extra in active.dropFirst() {
                await extra.end(nil, dismissalPolicy: .immediate)
            }
            return true
        }

        do {
            _ = try Activity.request(attributes: RestTimerAttributes(), content: content, pushType: nil)
            return true
        } catch {
            return false
        }
    }

    func end(immediate: Bool) async {
        await enqueue {
            await self.endInternal(immediate: immediate)
        }
    }

    private func endInternal(immediate: Bool) async {
        let policy: ActivityUIDismissalPolicy = immediate
            ? .immediate
            : .after(Date().addingTimeInterval(4))
        for activity in Activity<RestTimerAttributes>.activities where activity.activityState == .active || activity.activityState == .stale {
            await activity.end(nil, dismissalPolicy: policy)
        }
    }

    func startOrUpdateStreak(midnightMs: Double, streakDays: Int) async -> Bool {
        await enqueue {
            await self.startOrUpdateStreakInternal(midnightMs: midnightMs, streakDays: streakDays)
        }
    }

    private func startOrUpdateStreakInternal(midnightMs: Double, streakDays: Int) async -> Bool {
        guard ActivityAuthorizationInfo().areActivitiesEnabled, streakDays > 0 else {
            return false
        }
        let midnightDate = Date(timeIntervalSince1970: midnightMs / 1000.0)
        guard midnightDate > Date() else {
            await endStreakInternal(immediate: true)
            return false
        }
        let dayStart = Calendar.current.startOfDay(for: Date())
        let startDate = min(Date(), dayStart.addingTimeInterval(18 * 3600))
        let state = StreakAttributes.ContentState(
            startDate: startDate,
            midnightDate: midnightDate,
            streakDays: streakDays
        )
        let content = ActivityContent(state: state, staleDate: midnightDate)

        let all = Activity<StreakAttributes>.activities
        for stale in all where stale.activityState == .stale {
            await stale.end(nil, dismissalPolicy: .immediate)
        }
        let active = all.filter { $0.activityState == .active }
        if let current = active.first {
            await current.update(content)
            for extra in active.dropFirst() {
                await extra.end(nil, dismissalPolicy: .immediate)
            }
            return true
        }

        do {
            _ = try Activity.request(attributes: StreakAttributes(), content: content, pushType: nil)
            return true
        } catch {
            return false
        }
    }

    func endStreak(immediate: Bool) async {
        await enqueue {
            await self.endStreakInternal(immediate: immediate)
        }
    }

    private func endStreakInternal(immediate: Bool) async {
        let policy: ActivityUIDismissalPolicy = immediate
            ? .immediate
            : .after(Date().addingTimeInterval(4))
        for activity in Activity<StreakAttributes>.activities where activity.activityState == .active || activity.activityState == .stale {
            await activity.end(nil, dismissalPolicy: policy)
        }
    }
}
#endif

@objc(RestLiveActivityPlugin)
public final class RestLiveActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RestLiveActivityPlugin"
    public let jsName = "RestLiveActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isSupported", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startOrUpdate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "consumePendingAction", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startOrUpdateStreak", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "endStreak", returnType: CAPPluginReturnPromise)
    ]

    private var actionObserver: NSObjectProtocol?

    override public func load() {
        super.load()
        #if canImport(ActivityKit)
        actionObserver = NotificationCenter.default.addObserver(
            forName: .abRestTimerAction,
            object: nil,
            queue: .main
        ) { [weak self] notification in
            guard let self, let info = notification.userInfo as? [String: Any] else { return }
            self.notifyListeners("restAction", data: info)
        }
        #endif
    }

    deinit {
        if let actionObserver {
            NotificationCenter.default.removeObserver(actionObserver)
        }
    }

    private let coordinatorStorage: Any? = {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            return RestLiveActivityCoordinator()
        }
        #endif
        return nil
    }()

    @objc public func isSupported(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *), let coordinator = coordinatorStorage as? RestLiveActivityCoordinator {
            Task {
                let supported = await coordinator.isSupported()
                call.resolve(["supported": supported])
            }
            return
        }
        #endif
        call.resolve(["supported": false])
    }

    @objc public func startOrUpdate(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *), let coordinator = coordinatorStorage as? RestLiveActivityCoordinator {
            let endAtMs = call.getDouble("endAt")
            let totalSeconds = call.getInt("totalSeconds") ?? 60
            let pausedRemainingSeconds = call.getInt("pausedRemainingSeconds")
            let exerciseName = call.getString("exerciseName") ?? ""
            let nextSetInfo = call.getString("nextSetInfo") ?? ""
            let nextSetShort = call.getString("nextSetShort") ?? ""

            Task {
                let active = await coordinator.startOrUpdate(
                    endAtMs: endAtMs,
                    totalSeconds: totalSeconds,
                    pausedRemainingSeconds: pausedRemainingSeconds,
                    exerciseName: exerciseName,
                    nextSetInfo: nextSetInfo,
                    nextSetShort: nextSetShort
                )
                call.resolve(["active": active])
            }
            return
        }
        #endif
        call.resolve(["active": false])
    }

    @objc public func end(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *), let coordinator = coordinatorStorage as? RestLiveActivityCoordinator {
            let immediate = call.getBool("immediate") ?? true
            Task {
                await coordinator.end(immediate: immediate)
                call.resolve()
            }
            return
        }
        #endif
        call.resolve()
    }

    @objc public func consumePendingAction(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if let pending = RestPendingActionStore.shared.consume() {
            call.resolve(["action": pending])
            return
        }
        #endif
        call.resolve([:])
    }

    @objc public func startOrUpdateStreak(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *), let coordinator = coordinatorStorage as? RestLiveActivityCoordinator {
            let midnightMs = call.getDouble("midnightAt") ?? 0
            let streakDays = call.getInt("streakDays") ?? 0
            Task {
                let active = await coordinator.startOrUpdateStreak(midnightMs: midnightMs, streakDays: streakDays)
                call.resolve(["active": active])
            }
            return
        }
        #endif
        call.resolve(["active": false])
    }

    @objc public func endStreak(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *), let coordinator = coordinatorStorage as? RestLiveActivityCoordinator {
            let immediate = call.getBool("immediate") ?? true
            Task {
                await coordinator.endStreak(immediate: immediate)
                call.resolve()
            }
            return
        }
        #endif
        call.resolve()
    }
}
