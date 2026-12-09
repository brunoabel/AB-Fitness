import ActivityKit
import WidgetKit
import SwiftUI

@available(iOS 16.2, *)
private enum StreakStyle {
    // Bloco do logo igual ao ícone do app: preto com contorno branco subtil
    static let logoBadge = Color.black
    static let logoBadgeStroke = Color.white.opacity(0.18)
    static let secondaryText = Color(white: 0.62)
    static let track = Color.white.opacity(0.12)
}

@available(iOS 16.2, *)
private struct StreakLockScreenView: View {
    let state: StreakAttributes.ContentState
    var isStale: Bool = false

    var body: some View {
        let safeMidnight = max(state.midnightDate, state.startDate.addingTimeInterval(60))
        let dayLabel = state.streakDays == 1 ? ABText.t("1 dia", "1 dia", "1 day") : ABText.t("\(state.streakDays) dias", "\(state.streakDays) dias", "\(state.streakDays) days")

        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .center, spacing: 12) {
                ZStack {
                    RoundedRectangle(cornerRadius: 11, style: .continuous)
                        .fill(StreakStyle.logoBadge)
                        .overlay(
                            RoundedRectangle(cornerRadius: 11, style: .continuous)
                                .strokeBorder(StreakStyle.logoBadgeStroke, lineWidth: 1)
                        )
                    Image("ABLogo")
                        .renderingMode(.template)
                        .resizable()
                        .scaledToFit()
                        .foregroundStyle(.white)
                        .frame(width: 28, height: 28)
                }
                .frame(width: 40, height: 40)

                VStack(alignment: .leading, spacing: 2) {
                    Text(isStale ? ABText.t("DIA CONCLUÍDO", "DIA CONCLUÍDO", "DAY COMPLETE") : ABText.t("SEQUÊNCIA ATIVA", "SEQUÊNCIA ATIVA", "STREAK ACTIVE"))
                        .font(.system(size: 10, weight: .bold))
                        .tracking(1.1)
                        .foregroundStyle(StreakStyle.secondaryText)
                        .lineLimit(1)

                    Text(ABText.t("Sequência de \(dayLabel)", "Sequência de \(dayLabel)", "\(dayLabel) streak"))
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(.white)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)

                    Text(isStale ? ABText.t("Dia terminado à meia-noite", "Dia encerrado à meia-noite", "Day closed at midnight") : ABText.t("Um treino hoje mantém o ritmo até às 00:00", "Um treino hoje mantém o ritmo até 00:00", "One workout today keeps it alive until midnight"))
                        .font(.system(size: 12, weight: .medium))
                        .foregroundStyle(StreakStyle.secondaryText)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                Group {
                    if isStale {
                        Text("0:00")
                    } else {
                        Text(timerInterval: state.startDate...safeMidnight, countsDown: true)
                    }
                }
                .font(.system(size: 28, weight: .bold, design: .rounded))
                .monospacedDigit()
                .foregroundStyle(.white)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .multilineTextAlignment(.trailing)
                .frame(width: 96, alignment: .trailing)
            }

            Group {
                if isStale {
                    ProgressView(value: 1.0)
                        .progressViewStyle(.linear)
                } else {
                    ProgressView(
                        timerInterval: state.startDate...safeMidnight,
                        countsDown: false,
                        label: { EmptyView() },
                        currentValueLabel: { EmptyView() }
                    )
                }
            }
            .tint(.white)
            .frame(height: 6)
            .scaleEffect(x: 1, y: 1.5, anchor: .center)
            .background(StreakStyle.track)
            .clipShape(Capsule())
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .activityBackgroundTint(.black)
        .activitySystemActionForegroundColor(.white)
    }
}

@available(iOS 16.2, *)
struct StreakLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: StreakAttributes.self) { context in
            StreakLockScreenView(state: context.state, isStale: context.isStale)
        } dynamicIsland: { context in
            let state = context.state
            let isStale = context.isStale
            let safeMidnight = max(state.midnightDate, state.startDate.addingTimeInterval(60))
            let dayLabel = state.streakDays == 1 ? ABText.t("1 dia", "1 dia", "1 day") : ABText.t("\(state.streakDays) dias", "\(state.streakDays) dias", "\(state.streakDays) days")

            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    ZStack {
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .fill(StreakStyle.logoBadge)
                            .overlay(
                                RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .strokeBorder(StreakStyle.logoBadgeStroke, lineWidth: 1)
                            )
                        Image("ABLogo")
                            .renderingMode(.template)
                            .resizable()
                            .scaledToFit()
                            .foregroundStyle(.white)
                            .frame(width: 24, height: 24)
                    }
                    .frame(width: 36, height: 36)
                    .padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.center) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(ABText.t("SEQUÊNCIA ATIVA", "SEQUÊNCIA ATIVA", "STREAK ACTIVE"))
                            .font(.system(size: 10, weight: .bold))
                            .tracking(1.0)
                            .foregroundStyle(StreakStyle.secondaryText)
                            .lineLimit(1)
                        Text(ABText.t("Sequência de \(dayLabel)", "Sequência de \(dayLabel)", "\(dayLabel) streak"))
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .minimumScaleFactor(0.75)
                        Text(ABText.t("Acaba à meia-noite", "Termina à meia-noite", "Ends at midnight"))
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(StreakStyle.secondaryText)
                            .lineLimit(1)
                            .minimumScaleFactor(0.75)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Group {
                        if isStale {
                            Text("0:00")
                        } else {
                            Text(timerInterval: state.startDate...safeMidnight, countsDown: true)
                        }
                    }
                    .font(.system(size: 22, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .multilineTextAlignment(.trailing)
                    .padding(.trailing, 4)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Group {
                        if isStale {
                            ProgressView(value: 1.0)
                                .progressViewStyle(.linear)
                        } else {
                            ProgressView(
                                timerInterval: state.startDate...safeMidnight,
                                countsDown: false,
                                label: { EmptyView() },
                                currentValueLabel: { EmptyView() }
                            )
                        }
                    }
                    .tint(.white)
                    .frame(height: 6)
                    .scaleEffect(x: 1, y: 1.5, anchor: .center)
                    .background(StreakStyle.track)
                    .clipShape(Capsule())
                    .padding(.horizontal, 4)
                    .padding(.top, 4)
                }
            } compactLeading: {
                Image(systemName: "flame.fill")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(.white)
            } compactTrailing: {
                Group {
                    if isStale {
                        Text("0:00")
                    } else {
                        Text(timerInterval: state.startDate...safeMidnight, countsDown: true)
                    }
                }
                .font(.caption.weight(.bold))
                .monospacedDigit()
                .foregroundStyle(.white)
                .lineLimit(1)
                .minimumScaleFactor(0.65)
                .frame(maxWidth: 58, alignment: .trailing)
            } minimal: {
                Image(systemName: "flame.fill")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(.white)
            }
            .keylineTint(Color.white.opacity(0.28))
        }
    }
}
