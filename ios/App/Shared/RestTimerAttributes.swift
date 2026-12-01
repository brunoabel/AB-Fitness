import Foundation

#if canImport(ActivityKit)
import ActivityKit

@available(iOS 16.2, *)
public struct RestTimerAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var startDate: Date
        public var endDate: Date
        public var totalSeconds: Int
        public var pausedRemainingSeconds: Int?
        public var exerciseName: String
        public var nextSetInfo: String
        public var nextSetShort: String

        public var isPaused: Bool {
            pausedRemainingSeconds != nil
        }

        public init(
            startDate: Date,
            endDate: Date,
            totalSeconds: Int,
            pausedRemainingSeconds: Int? = nil,
            exerciseName: String = "",
            nextSetInfo: String = "",
            nextSetShort: String = ""
        ) {
            self.startDate = startDate
            self.endDate = endDate
            self.totalSeconds = totalSeconds
            self.pausedRemainingSeconds = pausedRemainingSeconds
            self.exerciseName = exerciseName
            self.nextSetInfo = nextSetInfo
            self.nextSetShort = nextSetShort
        }
    }

    public init() {}

    public static func formatRestDuration(_ seconds: Int) -> String {
        let clamped = max(0, seconds)
        let mins = clamped / 60
        let secs = clamped % 60
        return String(format: "%d:%02d", mins, secs)
    }
}
#endif
