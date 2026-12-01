import Foundation

#if canImport(ActivityKit)
import ActivityKit

@available(iOS 16.2, *)
public struct StreakAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var startDate: Date
        public var midnightDate: Date
        public var streakDays: Int

        public init(startDate: Date, midnightDate: Date, streakDays: Int) {
            self.startDate = startDate
            self.midnightDate = midnightDate
            self.streakDays = streakDays
        }
    }

    public init() {}
}
#endif
