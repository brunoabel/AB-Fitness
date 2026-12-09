import ActivityKit
import WidgetKit
import SwiftUI
#if canImport(AppIntents)
import AppIntents
#endif

@available(iOS 16.2, *)
private enum RestStyle {
    // Bloco do logo igual ao ícone do app: preto com contorno branco subtil
    static let logoBadge = Color.black
    static let logoBadgeStroke = Color.white.opacity(0.18)
    static let secondaryText = Color(white: 0.62)
    static let track = Color.white.opacity(0.12)
    static let buttonSurface = Color.white.opacity(0.14)
}

@available(iOS 16.2, *)
private struct RestLogoBadge: View {
    var size: CGFloat = 40
    var iconSize: CGFloat = 28

    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 11, style: .continuous)
                .fill(RestStyle.logoBadge)
                .overlay(
                    RoundedRectangle(cornerRadius: 11, style: .continuous)
                        .strokeBorder(RestStyle.logoBadgeStroke, lineWidth: 1)
                )
            Image("ABLogo")
                .renderingMode(.template)
                .resizable()
                .scaledToFit()
                .foregroundStyle(.white)
                .frame(width: iconSize, height: iconSize)
        }
        .frame(width: size, height: size)
    }
}

@available(iOS 16.2, *)
private struct RestLinearProgressBar: View {
    let startDate: Date
    let endDate: Date
    let totalSeconds: Int
    let pausedRemainingSeconds: Int?
    let isStale: Bool

    var body: some View {
        let safeEnd = max(endDate, startDate.addingTimeInterval(1))
        let pausedProgress: Double = {
            guard totalSeconds > 0, let paused = pausedRemainingSeconds else { return 0 }
            let elapsed = Double(max(0, totalSeconds - paused))
            return min(1, max(0, elapsed / Double(totalSeconds)))
        }()

        Group {
            if isStale {
                ProgressView(value: 1.0)
                    .progressViewStyle(.linear)
            } else if pausedRemainingSeconds != nil {
                ProgressView(value: pausedProgress)
                    .progressViewStyle(.linear)
            } else {
                ProgressView(
                    timerInterval: startDate...safeEnd,
                    countsDown: false,
                    label: { EmptyView() },
                    currentValueLabel: { EmptyView() }
                )
            }
        }
        .tint(.white)
        .frame(height: 6)
        .scaleEffect(x: 1, y: 1.5, anchor: .center)
        .background(RestStyle.track)
        .clipShape(Capsule())
    }
}

@available(iOS 16.2, *)
private struct RestTimerLockScreenView: View {
    let state: RestTimerAttributes.ContentState
    var isStale: Bool = false

    var body: some View {
        let safeEnd = max(state.endDate, state.startDate.addingTimeInterval(1))
        let staleSetPart = state.nextSetShort.isEmpty ? ABText.t("próxima série", "próxima série", "next set") : state.nextSetShort.lowercased()
        let staleHeadline = state.exerciseName.isEmpty
            ? ABText.t("Hora da \(staleSetPart)", "Hora da \(staleSetPart)", "Time for \(staleSetPart)")
            : ABText.t("Hora da \(staleSetPart) · \(state.exerciseName)", "Hora da \(staleSetPart) · \(state.exerciseName)", "Time for \(staleSetPart) · \(state.exerciseName)")

        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .center, spacing: 12) {
                RestLogoBadge(size: 40, iconSize: 28)

                VStack(alignment: .leading, spacing: 2) {
                    Text(state.isPaused ? ABText.t("EM PAUSA", "PAUSADO", "PAUSED") : (isStale ? ABText.t("DESCANSO CONCLUÍDO", "DESCANSO CONCLUÍDO", "REST DONE") : ABText.t("A SEGUIR", "PRÓXIMO", "UP NEXT")))
                        .font(.system(size: 10, weight: .bold))
                        .tracking(1.1)
                        .foregroundStyle(RestStyle.secondaryText)
                        .lineLimit(1)

                    if isStale {
                        Text(staleHeadline)
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                    } else {
                        Text(state.exerciseName.isEmpty ? ABText.t("Próximo exercício", "Próximo exercício", "Next exercise") : state.exerciseName)
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)

                        if !state.nextSetInfo.isEmpty {
                            Text(state.nextSetInfo)
                                .font(.system(size: 12, weight: .medium))
                                .foregroundStyle(RestStyle.secondaryText)
                                .lineLimit(1)
                                .minimumScaleFactor(0.8)
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                Group {
                    if isStale {
                        Label(ABText.t("Pronto", "Pronto", "Ready"), systemImage: "checkmark.circle.fill")
                            .font(.system(size: 14, weight: .bold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                    } else if let paused = state.pausedRemainingSeconds {
                        Text(RestTimerAttributes.formatRestDuration(paused))
                            .font(.system(size: 36, weight: .bold, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .minimumScaleFactor(0.65)
                    } else {
                        Text(timerInterval: state.startDate...safeEnd, countsDown: true)
                            .font(.system(size: 36, weight: .bold, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .minimumScaleFactor(0.65)
                    }
                }
                .multilineTextAlignment(.trailing)
                .frame(width: 92, alignment: .trailing)
            }

            RestLinearProgressBar(
                startDate: state.startDate,
                endDate: safeEnd,
                totalSeconds: state.totalSeconds,
                pausedRemainingSeconds: state.pausedRemainingSeconds,
                isStale: isStale
            )

            #if canImport(AppIntents)
            if #available(iOS 17.0, *), !isStale {
                HStack(spacing: 8) {
                    Button(intent: AddRestTimeIntent()) {
                        Text("+15s")
                            .font(.system(size: 12, weight: .bold))
                            .monospacedDigit()
                            .foregroundStyle(.white)
                            .frame(maxWidth: .infinity, minHeight: 32)
                            .background(RestStyle.buttonSurface)
                            .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)

                    Button(intent: SkipRestIntent()) {
                        Text(ABText.t("Saltar", "Pular", "Skip"))
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(.black)
                            .frame(maxWidth: .infinity, minHeight: 32)
                            .background(Color.white)
                            .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }
            }
            #endif
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .activityBackgroundTint(.black)
        .activitySystemActionForegroundColor(.white)
    }
}

@available(iOS 16.2, *)
private struct RestCircularRing: View {
    let startDate: Date
    let endDate: Date
    let totalSeconds: Int
    let pausedRemainingSeconds: Int?
    let isStale: Bool
    var size: CGFloat = 16

    var body: some View {
        let safeEnd = max(endDate, startDate.addingTimeInterval(1))
        let pausedProgress: Double = {
            guard totalSeconds > 0, let paused = pausedRemainingSeconds else { return 0 }
            let elapsed = Double(max(0, totalSeconds - paused))
            return min(1, max(0, elapsed / Double(totalSeconds)))
        }()

        Group {
            if isStale {
                ProgressView(value: 1.0)
                    .progressViewStyle(.circular)
            } else if pausedRemainingSeconds != nil {
                ProgressView(value: pausedProgress)
                    .progressViewStyle(.circular)
            } else {
                ProgressView(
                    timerInterval: startDate...safeEnd,
                    countsDown: false,
                    label: { EmptyView() },
                    currentValueLabel: { EmptyView() }
                )
                .progressViewStyle(.circular)
            }
        }
        .tint(.white)
        .frame(width: size, height: size)
    }
}

@available(iOS 16.2, *)
struct RestTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RestTimerAttributes.self) { context in
            RestTimerLockScreenView(state: context.state, isStale: context.isStale)
        } dynamicIsland: { context in
            let state = context.state
            let isStale = context.isStale
            let safeEnd = max(state.endDate, state.startDate.addingTimeInterval(1))
            let staleSetPart = state.nextSetShort.isEmpty ? ABText.t("próxima série", "próxima série", "next set") : state.nextSetShort.lowercased()
            let staleHeadline = state.exerciseName.isEmpty
                ? ABText.t("Hora da \(staleSetPart)", "Hora da \(staleSetPart)", "Time for \(staleSetPart)")
                : ABText.t("Hora da \(staleSetPart) · \(state.exerciseName)", "Hora da \(staleSetPart) · \(state.exerciseName)", "Time for \(staleSetPart) · \(state.exerciseName)")

            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    RestLogoBadge(size: 36, iconSize: 24)
                        .padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.center) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(state.isPaused ? ABText.t("EM PAUSA", "PAUSADO", "PAUSED") : (isStale ? ABText.t("DESCANSO CONCLUÍDO", "DESCANSO CONCLUÍDO", "REST DONE") : ABText.t("A SEGUIR", "PRÓXIMO", "UP NEXT")))
                            .font(.system(size: 10, weight: .bold))
                            .tracking(1.0)
                            .foregroundStyle(RestStyle.secondaryText)
                            .lineLimit(1)

                        if isStale {
                            Text(staleHeadline)
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundStyle(.white)
                                .lineLimit(1)
                                .minimumScaleFactor(0.75)
                        } else {
                            Text(state.exerciseName.isEmpty ? ABText.t("Próximo exercício", "Próximo exercício", "Next exercise") : state.exerciseName)
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundStyle(.white)
                                .lineLimit(1)
                                .minimumScaleFactor(0.75)
                            if !state.nextSetInfo.isEmpty {
                                Text(state.nextSetInfo)
                                    .font(.system(size: 11, weight: .medium))
                                    .foregroundStyle(RestStyle.secondaryText)
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.75)
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Group {
                        if isStale {
                            Image(systemName: "checkmark.circle.fill")
                                .font(.system(size: 22, weight: .bold))
                                .foregroundStyle(.white)
                        } else if let paused = state.pausedRemainingSeconds {
                            Text(RestTimerAttributes.formatRestDuration(paused))
                        } else {
                            Text(timerInterval: state.startDate...safeEnd, countsDown: true)
                        }
                    }
                    .font(.system(size: 26, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .multilineTextAlignment(.trailing)
                    .padding(.trailing, 4)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 8) {
                        RestLinearProgressBar(
                            startDate: state.startDate,
                            endDate: safeEnd,
                            totalSeconds: state.totalSeconds,
                            pausedRemainingSeconds: state.pausedRemainingSeconds,
                            isStale: isStale
                        )

                        #if canImport(AppIntents)
                        if #available(iOS 17.0, *), !isStale {
                            HStack(spacing: 8) {
                                Button(intent: AddRestTimeIntent()) {
                                    Text("+15s")
                                        .font(.system(size: 12, weight: .bold))
                                        .monospacedDigit()
                                        .foregroundStyle(.white)
                                        .frame(maxWidth: .infinity, minHeight: 30)
                                        .background(RestStyle.buttonSurface)
                                        .clipShape(Capsule())
                                }
                                .buttonStyle(.plain)

                                Button(intent: SkipRestIntent()) {
                                    Text(ABText.t("Saltar", "Pular", "Skip"))
                                        .font(.system(size: 12, weight: .bold))
                                        .foregroundStyle(.black)
                                        .frame(maxWidth: .infinity, minHeight: 30)
                                        .background(Color.white)
                                        .clipShape(Capsule())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        #endif
                    }
                    .padding(.horizontal, 4)
                    .padding(.top, 4)
                }
            } compactLeading: {
                Image("ABLogo")
                    .renderingMode(.template)
                    .resizable()
                    .scaledToFit()
                    .foregroundStyle(.white)
                    .frame(width: 15, height: 15)
            } compactTrailing: {
                HStack(spacing: 4) {
                    RestCircularRing(
                        startDate: state.startDate,
                        endDate: safeEnd,
                        totalSeconds: state.totalSeconds,
                        pausedRemainingSeconds: state.pausedRemainingSeconds,
                        isStale: isStale,
                        size: 14
                    )

                    if isStale {
                        Text(ABText.t("Pronto", "Pronto", "Ready"))
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                    } else if let paused = state.pausedRemainingSeconds {
                        Text(RestTimerAttributes.formatRestDuration(paused))
                            .font(.caption.weight(.bold))
                            .monospacedDigit()
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .minimumScaleFactor(0.65)
                            .frame(maxWidth: 44, alignment: .trailing)
                    } else {
                        Text(timerInterval: state.startDate...safeEnd, countsDown: true)
                            .font(.caption.weight(.bold))
                            .monospacedDigit()
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .minimumScaleFactor(0.65)
                            .frame(maxWidth: 44, alignment: .trailing)
                    }
                }
            } minimal: {
                ZStack {
                    RestCircularRing(
                        startDate: state.startDate,
                        endDate: safeEnd,
                        totalSeconds: state.totalSeconds,
                        pausedRemainingSeconds: state.pausedRemainingSeconds,
                        isStale: isStale,
                        size: 20
                    )
                    Image("ABLogo")
                        .renderingMode(.template)
                        .resizable()
                        .scaledToFit()
                        .foregroundStyle(.white)
                        .frame(width: 9, height: 9)
                }
            }
            .keylineTint(Color.white.opacity(0.28))
        }
    }
}
