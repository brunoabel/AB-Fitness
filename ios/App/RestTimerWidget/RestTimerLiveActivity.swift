import ActivityKit
import WidgetKit
import SwiftUI

@available(iOS 16.2, *)
private enum RestStyle {
    static let navyBadge = Color(red: 0.114, green: 0.208, blue: 0.341)
    static let secondaryText = Color(white: 0.62)
    static let track = Color.white.opacity(0.12)
}

@available(iOS 16.2, *)
private struct RestTimerLockScreenView: View {
    let state: RestTimerAttributes.ContentState
    var isStale: Bool = false

    var body: some View {
        let safeEnd = max(state.endDate, state.startDate.addingTimeInterval(1))
        let pausedSeconds = state.pausedRemainingSeconds ?? 0
        let pausedProgress: Double = state.totalSeconds > 0
            ? min(1, max(0, Double(pausedSeconds) / Double(state.totalSeconds)))
            : 0

        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .center, spacing: 12) {
                ZStack {
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(RestStyle.navyBadge)
                    Image(systemName: state.isPaused ? "pause.fill" : "timer")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(.white)
                }
                .frame(width: 36, height: 36)

                VStack(alignment: .leading, spacing: 2) {
                    Text(state.isPaused ? "EM PAUSA" : (isStale ? "DESCANSO CONCLUÍDO" : "DESCANSO"))
                        .font(.system(size: 10, weight: .bold))
                        .tracking(1.1)
                        .foregroundStyle(RestStyle.secondaryText)

                    if !state.exerciseName.isEmpty {
                        Text(state.exerciseName)
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                    }

                    if !state.nextSetInfo.isEmpty {
                        Text(state.nextSetInfo)
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(RestStyle.secondaryText)
                            .lineLimit(1)
                    }
                }

                Spacer(minLength: 8)

                if let paused = state.pausedRemainingSeconds {
                    Text(RestTimerAttributes.formatRestDuration(paused))
                        .font(.system(size: 32, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                        .multilineTextAlignment(.trailing)
                } else {
                    Text(timerInterval: state.startDate...safeEnd, countsDown: true)
                        .font(.system(size: 32, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                        .multilineTextAlignment(.trailing)
                }
            }

            if state.isPaused {
                ProgressView(value: pausedProgress)
                    .progressViewStyle(.linear)
                    .tint(.white)
                    .background(RestStyle.track)
                    .clipShape(Capsule())
            } else {
                ProgressView(
                    timerInterval: state.startDate...safeEnd,
                    countsDown: true,
                    label: { EmptyView() },
                    currentValueLabel: { EmptyView() }
                )
                .tint(.white)
                .background(RestStyle.track)
                .clipShape(Capsule())
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 14)
        .activityBackgroundTint(.black)
        .activitySystemActionForegroundColor(.white)
    }
}

@available(iOS 16.2, *)
struct RestTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RestTimerAttributes.self) { context in
            RestTimerLockScreenView(state: context.state, isStale: context.isStale)
        } dynamicIsland: { context in
            let state = context.state
            let safeEnd = max(state.endDate, state.startDate.addingTimeInterval(1))
            let pausedSeconds = state.pausedRemainingSeconds ?? 0
            let pausedProgress: Double = state.totalSeconds > 0
                ? min(1, max(0, Double(pausedSeconds) / Double(state.totalSeconds)))
                : 0

            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(state.isPaused ? "EM PAUSA" : "DESCANSO")
                            .font(.system(size: 10, weight: .bold))
                            .tracking(1.0)
                            .foregroundStyle(RestStyle.secondaryText)
                        if !state.exerciseName.isEmpty {
                            Text(state.exerciseName)
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundStyle(.white)
                                .lineLimit(1)
                        }
                    }
                    .padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Group {
                        if let paused = state.pausedRemainingSeconds {
                            Text(RestTimerAttributes.formatRestDuration(paused))
                        } else {
                            Text(timerInterval: state.startDate...safeEnd, countsDown: true)
                        }
                    }
                    .font(.title2.weight(.bold))
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .multilineTextAlignment(.trailing)
                    .padding(.trailing, 4)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 8) {
                        if !state.nextSetInfo.isEmpty {
                            Text(state.nextSetInfo)
                                .font(.system(size: 12, weight: .medium))
                                .foregroundStyle(RestStyle.secondaryText)
                                .lineLimit(1)
                        }
                        if state.isPaused {
                            ProgressView(value: pausedProgress)
                                .progressViewStyle(.linear)
                                .tint(.white)
                                .background(RestStyle.track)
                                .clipShape(Capsule())
                        } else {
                            ProgressView(
                                timerInterval: state.startDate...safeEnd,
                                countsDown: true,
                                label: { EmptyView() },
                                currentValueLabel: { EmptyView() }
                            )
                            .tint(.white)
                            .background(RestStyle.track)
                            .clipShape(Capsule())
                        }
                    }
                    .padding(.horizontal, 4)
                }
            } compactLeading: {
                Image(systemName: state.isPaused ? "pause.fill" : "timer")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(.white)
            } compactTrailing: {
                Group {
                    if let paused = state.pausedRemainingSeconds {
                        Text(RestTimerAttributes.formatRestDuration(paused))
                    } else {
                        Text(timerInterval: state.startDate...safeEnd, countsDown: true)
                    }
                }
                .font(.caption.weight(.bold))
                .monospacedDigit()
                .foregroundStyle(.white)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .multilineTextAlignment(.trailing)
                .frame(maxWidth: 56, alignment: .trailing)
            } minimal: {
                Image(systemName: state.isPaused ? "pause.fill" : "timer")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(.white)
            }
            .keylineTint(Color.white.opacity(0.28))
        }
    }
}
