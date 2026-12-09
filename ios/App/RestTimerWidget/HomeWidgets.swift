import WidgetKit
import SwiftUI
#if canImport(AppIntents)
import AppIntents
#endif

// MARK: - Estilo (espelha os tokens de src/index.css: app #000000, pro #5b8def)

private enum HW {
    static let canvas = Color.black
    static let secondary = Color(white: 0.62)
    static let track = Color.white.opacity(0.12)
    static let pro = Color(red: 0x5B / 255, green: 0x8D / 255, blue: 0xEF / 255)
    static let surface = Color.white.opacity(0.10)
}

private enum HWLink {
    static let workout = URL(string: "abfitness://open?tab=dashboard")!
    static let running = URL(string: "abfitness://open?tab=running")!
    static let reminders = URL(string: "abfitness://open?tab=dashboard&focus=reminders")!
}

/// Textos de reserva antes de a app gravar o primeiro resumo (galeria de widgets, primeira instalação).
private enum HWFallback {
    static var lang: String {
        let first = Locale.preferredLanguages.first?.lowercased() ?? "pt-pt"
        if first.hasPrefix("pt-br") { return "pt-BR" }
        if first.hasPrefix("pt") { return "pt-PT" }
        return "en"
    }

    static func t(_ ptPT: String, _ ptBR: String, _ en: String) -> String {
        switch lang {
        case "pt-BR": return ptBR
        case "pt-PT": return ptPT
        default: return en
        }
    }

    static var openApp: String { t("Abre a AB Fitness para começar", "Abra o AB Fitness para começar", "Open AB Fitness to get started") }
    static var reminders: String { t("Lembretes", "Lembretes", "Reminders") }
    static var remindersEmpty: String { t("Sem lembretes hoje", "Sem lembretes hoje", "No reminders today") }
    static var remindersLocked: String { t("Lembretes diários", "Lembretes diários", "Daily reminders") }
    static var remindersLockedHint: String { t("Escreve o teu e recebe-o todos os dias. PRO.", "Escreva o seu e receba todo dia. PRO.", "Write your own, get it every day. PRO.") }
}

// MARK: - Estado resolvido para a data da entrada da timeline

struct HomeWidgetState {
    let snapshot: HomeWidgetSnapshot?
    let today: HomeWidgetSnapshot.Day?
    let tomorrow: HomeWidgetSnapshot.Day?
    let doneToday: Bool
    let waterMl: Int
    let runKm: Double
    let streakDays: Int?
    let streakSecured: Bool
    var isPro: Bool = false
    var todayReminders: [HomeWidgetSnapshot.Reminder] = []
    var doneReminderIds: Set<String> = []

    var labels: HomeWidgetSnapshot.Labels? { snapshot?.labels }

    static func resolve(_ snapshot: HomeWidgetSnapshot?, at date: Date) -> HomeWidgetState {
        guard let s = snapshot else {
            return HomeWidgetState(snapshot: nil, today: nil, tomorrow: nil, doneToday: false, waterMl: 0, runKm: 0, streakDays: nil, streakSecured: false)
        }
        let cal = Calendar.current
        let todayKey = HomeWidgetStore.dayKey(for: date)
        let sameDay = s.dayKey == todayKey
        let sameWeek = mondayKey(for: date) == s.weekStart

        func day(on d: Date) -> HomeWidgetSnapshot.Day? {
            let weekday = cal.component(.weekday, from: d) - 1 // 0 = domingo, como Date.getDay() no JS
            let list = mondayKey(for: d) == s.weekStart ? s.week : s.nextWeek
            return list.first { $0.dayId == weekday }
        }

        let tomorrowDate = cal.date(byAdding: .day, value: 1, to: date) ?? date
        let yesterdayKey = HomeWidgetStore.dayKey(for: cal.date(byAdding: .day, value: -1, to: date) ?? date)

        var streakDays: Int?
        var secured = false
        if sameDay {
            streakDays = s.streak.days
            secured = s.streak.secured
        } else if s.dayKey == yesterdayKey && s.streak.secured {
            streakDays = s.streak.days
        }

        let weekday = cal.component(.weekday, from: date) - 1
        let reminders = (s.reminders ?? [])
            .filter { $0.days.contains(weekday) }
            .sorted { $0.hour * 60 + $0.minute < $1.hour * 60 + $1.minute }
        let done = s.remindersDone.flatMap { $0.dayKey == todayKey ? Set($0.ids) : nil } ?? []

        return HomeWidgetState(
            snapshot: s,
            today: day(on: date),
            tomorrow: day(on: tomorrowDate),
            doneToday: sameDay && s.doneToday,
            waterMl: (s.waterDayKey ?? s.dayKey) == todayKey ? s.water.consumedMl : 0,
            runKm: sameWeek ? s.run.weekKm : 0,
            streakDays: streakDays,
            streakSecured: secured,
            isPro: s.isPro ?? false,
            todayReminders: reminders,
            doneReminderIds: done
        )
    }

    /// Próximo lembrete por fazer (ou o último, se já estão todos feitos).
    var nextReminder: HomeWidgetSnapshot.Reminder? {
        todayReminders.first { !doneReminderIds.contains($0.id) } ?? todayReminders.last
    }

    func remindersLabel(_ keyPath: KeyPath<HomeWidgetSnapshot.Labels, String?>, _ fallback: String) -> String {
        labels?[keyPath: keyPath] ?? fallback
    }

    static func mondayKey(for date: Date) -> String {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = .current
        let weekday = cal.component(.weekday, from: date) // 1 = domingo
        let diff = weekday == 1 ? -6 : 2 - weekday
        let monday = cal.date(byAdding: .day, value: diff, to: date) ?? date
        return HomeWidgetStore.dayKey(for: monday)
    }

    func formatKm(_ km: Double) -> String {
        let f = NumberFormatter()
        f.locale = Locale(identifier: snapshot?.locale ?? "pt-PT")
        f.minimumFractionDigits = 0
        f.maximumFractionDigits = 1
        return f.string(from: NSNumber(value: km)) ?? String(format: "%.1f", km)
    }

    func formatLiters(_ ml: Int) -> String {
        let f = NumberFormatter()
        f.locale = Locale(identifier: snapshot?.locale ?? "pt-PT")
        f.minimumFractionDigits = 1
        f.maximumFractionDigits = 1
        return f.string(from: NSNumber(value: Double(ml) / 1000)) ?? "0"
    }
}

// MARK: - Timeline

struct HomeWidgetEntry: TimelineEntry {
    let date: Date
    let state: HomeWidgetState
}

struct HomeWidgetProvider: TimelineProvider {
    func placeholder(in context: Context) -> HomeWidgetEntry {
        HomeWidgetEntry(date: Date(), state: .resolve(Self.sample, at: Date()))
    }

    func getSnapshot(in context: Context, completion: @escaping (HomeWidgetEntry) -> Void) {
        let now = Date()
        let stored = HomeWidgetStore.loadSnapshot()
        completion(HomeWidgetEntry(date: now, state: .resolve(stored ?? (context.isPreview ? Self.sample : nil), at: now)))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<HomeWidgetEntry>) -> Void) {
        let now = Date()
        let stored = HomeWidgetStore.loadSnapshot()
        // Uma entrada agora e outra à meia-noite: o treino, a água e a semana mudam de dia sem abrir a app
        let midnight = Calendar.current.startOfDay(for: Calendar.current.date(byAdding: .day, value: 1, to: now) ?? now)
        let entries = [
            HomeWidgetEntry(date: now, state: .resolve(stored, at: now)),
            HomeWidgetEntry(date: midnight, state: .resolve(stored, at: midnight))
        ]
        completion(Timeline(entries: entries, policy: .after(midnight.addingTimeInterval(60))))
    }

    /// Exemplo da galeria de widgets, no idioma do telefone.
    static var sample: HomeWidgetSnapshot {
        let t = HWFallback.t
        let days = (0..<7).map { id in
            HomeWidgetSnapshot.Day(
                dayId: id,
                title: id == 0 ? t("Descanso", "Descanso", "Rest") : t("Superior e Peitoral", "Superior e Peitoral", "Upper Body & Chest"),
                subtitle: t("Força e hipertrofia", "Força e hipertrofia", "Strength & hypertrophy"),
                exercises: 6,
                minutes: 45,
                rest: id == 0
            )
        }
        let now = Date()
        return HomeWidgetSnapshot(
            v: 1,
            locale: HWFallback.lang,
            dayKey: HomeWidgetStore.dayKey(for: now),
            weekStart: HomeWidgetState.mondayKey(for: now),
            glassMl: 250,
            week: days,
            nextWeek: days,
            doneToday: false,
            run: .init(weekKm: 12.4, goalKm: 20, runs: 3),
            water: .init(consumedMl: 1250, targetMl: 2800),
            waterDayKey: nil,
            streak: .init(days: 6, secured: false),
            isPro: true,
            reminders: [
                .init(id: "s1", text: t("Tomar creatina", "Tomar creatina", "Take creatine"), hour: 8, minute: 0, days: Array(0...6)),
                .init(id: "s2", text: t("Alongar 10 min", "Alongar 10 min", "Stretch 10 min"), hour: 21, minute: 30, days: Array(0...6))
            ],
            remindersDone: .init(dayKey: HomeWidgetStore.dayKey(for: now), ids: ["s1"]),
            labels: .init(
                workoutToday: t("Treino de hoje", "Treino de hoje", "Today's workout"),
                rest: t("Descanso", "Descanso", "Rest day"),
                tomorrow: t("Amanhã", "Amanhã", "Tomorrow"),
                done: t("Feito", "Feito", "Done"),
                pending: t("Por fazer", "A fazer", "To do"),
                exercises: t("exercícios", "exercícios", "exercises"),
                weekRun: t("Corrida da semana", "Corrida da semana", "Weekly run"),
                kmLeft: t("Faltam {km} km", "Faltam {km} km", "{km} km to go"),
                goalReached: t("Meta batida", "Meta batida", "Goal reached"),
                water: t("Água", "Água", "Water"),
                streak: t("Sequência", "Sequência", "Streak"),
                day: t("dia", "dia", "day"),
                days: t("dias", "dias", "days"),
                goals: t("Metas de hoje", "Metas de hoje", "Today's goals"),
                workout: t("Treino", "Treino", "Workout"),
                reminders: HWFallback.reminders,
                remindersEmpty: HWFallback.remindersEmpty,
                remindersLocked: HWFallback.remindersLocked,
                remindersLockedHint: HWFallback.remindersLockedHint
            )
        )
    }
}

// MARK: - Peças partilhadas

private struct HWEyebrow: View {
    let text: String
    var body: some View {
        Text(text.uppercased())
            .font(.system(size: 10, weight: .bold))
            .tracking(1.0)
            .foregroundStyle(HW.secondary)
            .lineLimit(1)
    }
}

private struct HWLogo: View {
    var size: CGFloat = 20
    var body: some View {
        Image("ABLogo")
            .renderingMode(.template)
            .resizable()
            .scaledToFit()
            .foregroundStyle(.white)
            .frame(width: size, height: size)
    }
}

private struct HWBar: View {
    let progress: Double
    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(HW.track)
                Capsule().fill(HW.pro).frame(width: max(4, geo.size.width * min(1, max(0, progress))))
            }
        }
        .frame(height: 5)
    }
}

private struct HWRing<Center: View>: View {
    let progress: Double
    var lineWidth: CGFloat = 6
    @ViewBuilder let center: () -> Center
    var body: some View {
        ZStack {
            Circle().stroke(HW.track, lineWidth: lineWidth)
            Circle()
                .trim(from: 0, to: min(1, max(0, progress)))
                .stroke(HW.pro, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                .rotationEffect(.degrees(-90))
            center()
        }
    }
}

private struct HWEmpty: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HWLogo(size: 22)
            Spacer(minLength: 0)
            Text(HWFallback.openApp)
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(.white)
                .lineLimit(3)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

extension View {
    /// Fundo preto: containerBackground no iOS 17 (obrigatório), fundo simples no iOS 16.
    @ViewBuilder
    func hwBackground() -> some View {
        if #available(iOS 17.0, *) {
            containerBackground(for: .widget) { HW.canvas }
        } else {
            padding().background(HW.canvas)
        }
    }

    @ViewBuilder
    func hwAccessoryBackground() -> some View {
        if #available(iOS 17.0, *) {
            containerBackground(for: .widget) { Color.clear }
        } else {
            self
        }
    }
}

// MARK: - Treino de hoje

struct TodayWorkoutView: View {
    @Environment(\.widgetFamily) private var family
    let state: HomeWidgetState

    var body: some View {
        Group {
            if let labels = state.labels, let day = state.today {
                switch family {
                case .accessoryInline:
                    Text(day.rest ? labels.rest : "\(labels.workoutToday): \(day.title)")
                case .accessoryRectangular:
                    rectangular(day, labels)
                case .systemMedium:
                    medium(day, labels)
                default:
                    small(day, labels)
                }
            } else if family == .accessoryInline || family == .accessoryRectangular {
                Text(HWFallback.openApp)
            } else {
                HWEmpty()
            }
        }
        .widgetURL(HWLink.workout)
    }

    private func stats(_ day: HomeWidgetSnapshot.Day, _ labels: HomeWidgetSnapshot.Labels) -> String {
        day.minutes > 0 ? "\(day.exercises) \(labels.exercises) · \(day.minutes) min" : "\(day.exercises) \(labels.exercises)"
    }

    private func header(_ labels: HomeWidgetSnapshot.Labels) -> some View {
        HStack(spacing: 6) {
            HWLogo(size: 16)
            HWEyebrow(text: labels.workoutToday)
            Spacer(minLength: 0)
            if state.doneToday {
                Image(systemName: "checkmark.circle.fill")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(HW.pro)
            }
        }
    }

    private func small(_ day: HomeWidgetSnapshot.Day, _ labels: HomeWidgetSnapshot.Labels) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            header(labels)
            Spacer(minLength: 0)
            Text(day.rest ? labels.rest : day.title)
                .font(.system(size: 18, weight: .bold))
                .foregroundStyle(.white)
                .lineLimit(3)
                .minimumScaleFactor(0.8)
            Text(footer(day, labels))
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(HW.secondary)
                .lineLimit(2)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private func footer(_ day: HomeWidgetSnapshot.Day, _ labels: HomeWidgetSnapshot.Labels) -> String {
        if state.doneToday { return labels.done }
        if day.rest {
            if let next = state.tomorrow, !next.rest { return "\(labels.tomorrow): \(next.title)" }
            return day.subtitle
        }
        return stats(day, labels)
    }

    private func medium(_ day: HomeWidgetSnapshot.Day, _ labels: HomeWidgetSnapshot.Labels) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            header(labels)
            Spacer(minLength: 0)
            Text(day.rest ? labels.rest : day.title)
                .font(.system(size: 20, weight: .bold))
                .foregroundStyle(.white)
                .lineLimit(2)
                .minimumScaleFactor(0.8)
            if day.rest || state.doneToday {
                Text(footer(day, labels))
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(HW.secondary)
                    .lineLimit(1)
            } else {
                HStack(alignment: .firstTextBaseline, spacing: 18) {
                    metric("\(day.exercises)", labels.exercises)
                    if day.minutes > 0 { metric("\(day.minutes)", "min") }
                    Spacer(minLength: 0)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private func metric(_ value: String, _ unit: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 4) {
            Text(value)
                .font(.system(size: 26, weight: .bold, design: .rounded))
                .monospacedDigit()
                .foregroundStyle(.white)
            Text(unit)
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(HW.secondary)
        }
    }

    private func rectangular(_ day: HomeWidgetSnapshot.Day, _ labels: HomeWidgetSnapshot.Labels) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(state.doneToday ? labels.done : labels.workoutToday)
                .font(.system(size: 11, weight: .semibold))
                .widgetAccentable()
            Text(day.rest ? labels.rest : day.title)
                .font(.system(size: 15, weight: .bold))
                .lineLimit(1)
            Text(footer(day, labels))
                .font(.system(size: 12))
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct TodayWorkoutWidget: Widget {
    let kind = "ABTodayWorkout"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HomeWidgetProvider()) { entry in
            TodayWorkoutView(state: entry.state).hwBackgroundFor(entry)
        }
        .configurationDisplayName(HWFallback.t("Treino de hoje", "Treino de hoje", "Today's workout"))
        .description(HWFallback.t("O treino do plano para hoje.", "O treino do plano para hoje.", "Your plan's workout for today."))
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}

// MARK: - Corrida da semana

struct WeeklyRunView: View {
    @Environment(\.widgetFamily) private var family
    let state: HomeWidgetState

    var body: some View {
        Group {
            if let s = state.snapshot {
                let goal = max(1, s.run.goalKm)
                let progress = state.runKm / goal
                switch family {
                case .accessoryCircular:
                    Gauge(value: min(1, progress)) {
                        Text("km")
                    } currentValueLabel: {
                        Text(state.formatKm(state.runKm))
                    }
                    .gaugeStyle(.accessoryCircularCapacity)
                case .accessoryRectangular:
                    VStack(alignment: .leading, spacing: 2) {
                        Text(s.labels.weekRun)
                            .font(.system(size: 11, weight: .semibold))
                            .widgetAccentable()
                        Text("\(state.formatKm(state.runKm)) / \(state.formatKm(goal)) km")
                            .font(.system(size: 15, weight: .bold))
                        Gauge(value: min(1, progress)) { EmptyView() }
                            .gaugeStyle(.accessoryLinearCapacity)
                    }
                default:
                    small(s, goal: goal, progress: progress)
                }
            } else if family == .accessoryCircular || family == .accessoryRectangular {
                Image(systemName: "figure.run")
            } else {
                HWEmpty()
            }
        }
        .widgetURL(HWLink.running)
    }

    private func small(_ s: HomeWidgetSnapshot, goal: Double, progress: Double) -> some View {
        let remaining = max(0, goal - state.runKm)
        return VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 6) {
                Image(systemName: "figure.run")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(.white)
                HWEyebrow(text: s.labels.weekRun)
            }
            Spacer(minLength: 0)
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(state.formatKm(state.runKm))
                    .font(.system(size: 38, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
                Text("/ \(state.formatKm(goal)) km")
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(HW.secondary)
                    .lineLimit(1)
            }
            HWBar(progress: progress)
            Text(remaining <= 0 ? s.labels.goalReached : s.labels.kmLeft.replacingOccurrences(of: "{km}", with: state.formatKm(remaining)))
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(HW.secondary)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

struct WeeklyRunWidget: Widget {
    let kind = "ABWeeklyRun"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HomeWidgetProvider()) { entry in
            WeeklyRunView(state: entry.state).hwBackgroundFor(entry)
        }
        .configurationDisplayName(HWFallback.t("Corrida da semana", "Corrida da semana", "Weekly run"))
        .description(HWFallback.t("Quilómetros da semana face à tua meta.", "Quilômetros da semana em relação à sua meta.", "This week's distance against your goal."))
        .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryRectangular])
    }
}

// MARK: - Metas de hoje (treino, água, sequência; lembrete e botão de água no PRO)

#if canImport(AppIntents)
@available(iOS 17.0, *)
struct AddWaterIntent: AppIntent {
    static var title: LocalizedStringResource = "Registar um copo de água"
    static var description = IntentDescription("Soma um copo de água à meta de hoje na AB Fitness.")

    func perform() async throws -> some IntentResult {
        guard let snapshot = HomeWidgetStore.loadSnapshot(), snapshot.isPro == true else { return .result() }
        let dayKey = HomeWidgetStore.dayKey(for: Date())
        HomeWidgetStore.addPendingWater(ml: snapshot.glassMl, dayKey: dayKey)
        HomeWidgetStore.applyWaterLocally(ml: snapshot.glassMl, dayKey: dayKey)
        return .result()
    }
}

@available(iOS 17.0, *)
struct ToggleReminderIntent: AppIntent {
    static var title: LocalizedStringResource = "Marcar lembrete como feito"
    static var description = IntentDescription("Marca ou desmarca um lembrete diário da AB Fitness.")

    @Parameter(title: "Lembrete")
    var reminderId: String

    init() {}

    init(reminderId: String) {
        self.reminderId = reminderId
    }

    func perform() async throws -> some IntentResult {
        guard HomeWidgetStore.loadSnapshot()?.isPro == true else { return .result() }
        HomeWidgetStore.toggleReminder(id: reminderId, dayKey: HomeWidgetStore.dayKey(for: Date()))
        return .result()
    }
}
#endif

/// Círculo de feito: botão interativo no iOS 17, ícone simples no iOS 16.
private struct HWReminderCheck: View {
    let reminder: HomeWidgetSnapshot.Reminder
    let done: Bool
    var size: CGFloat = 22

    var body: some View {
        let icon = Image(systemName: done ? "checkmark.circle.fill" : "circle")
            .font(.system(size: size, weight: .regular))
            .foregroundStyle(done ? HW.pro : HW.secondary)
        #if canImport(AppIntents)
        if #available(iOS 17.0, *) {
            Button(intent: ToggleReminderIntent(reminderId: reminder.id)) { icon }
                .buttonStyle(.plain)
        } else {
            icon
        }
        #else
        icon
        #endif
    }
}

private struct HWReminderRow: View {
    let reminder: HomeWidgetSnapshot.Reminder
    let done: Bool
    var extra: Int = 0

    var body: some View {
        HStack(spacing: 8) {
            HWReminderCheck(reminder: reminder, done: done, size: 20)
            Text(reminder.text)
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(done ? HW.secondary : .white)
                .strikethrough(done, color: HW.secondary)
                .lineLimit(1)
            Spacer(minLength: 4)
            if extra > 0 {
                Text("+\(extra)")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(HW.secondary)
            }
            Text(reminder.time)
                .font(.system(size: 12, weight: .medium))
                .monospacedDigit()
                .foregroundStyle(HW.secondary)
        }
    }
}

/// Convite do plano gratuito: o lugar do lembrete com cadeado, leva ao cartão dos lembretes na app.
private struct HWReminderLocked: View {
    let state: HomeWidgetState

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: "lock.fill")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(HW.pro)
            Text(state.remindersLabel(\.remindersLocked, HWFallback.remindersLocked))
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(.white)
                .lineLimit(1)
            Spacer(minLength: 4)
            Text("PRO")
                .font(.system(size: 10, weight: .bold))
                .tracking(0.8)
                .foregroundStyle(HW.pro)
        }
    }
}

struct DailyGoalsView: View {
    let state: HomeWidgetState

    var body: some View {
        Group {
            if let s = state.snapshot {
                content(s)
            } else {
                HWEmpty()
            }
        }
        .widgetURL(HWLink.workout)
    }

    private func content(_ s: HomeWidgetSnapshot) -> some View {
        let labels = s.labels
        let isRest = state.today?.rest ?? false
        let target = max(1, s.water.targetMl)
        return VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 6) {
                HWLogo(size: 16)
                HWEyebrow(text: labels.goals)
                Spacer(minLength: 0)
                if state.isPro { waterButton(s) }
            }
            HStack(alignment: .top, spacing: 0) {
                column(state.doneToday ? labels.done : (isRest ? labels.rest : labels.pending)) {
                    HWRing(progress: state.doneToday || isRest ? 1 : 0, lineWidth: 4) {
                        Image(systemName: state.doneToday ? "checkmark" : (isRest ? "moon.zzz.fill" : "dumbbell.fill"))
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(.white)
                    }
                    .frame(width: 40, height: 40)
                }

                column("/ \(state.formatLiters(target)) L") {
                    HWRing(progress: Double(state.waterMl) / Double(target), lineWidth: 4) {
                        Text(state.formatLiters(state.waterMl))
                            .font(.system(size: 12, weight: .bold, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(.white)
                            .minimumScaleFactor(0.7)
                    }
                    .frame(width: 40, height: 40)
                }

                column((state.streakDays ?? 0) == 1 ? labels.day : labels.days) {
                    HStack(alignment: .firstTextBaseline, spacing: 2) {
                        Image(systemName: "flame.fill")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(state.streakSecured ? .white : HW.secondary)
                        Text(state.streakDays.map(String.init) ?? "–")
                            .font(.system(size: 26, weight: .bold, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(.white)
                    }
                    .frame(height: 40)
                }
            }
            reminderRow
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    @ViewBuilder
    private var reminderRow: some View {
        if !state.isPro {
            Link(destination: HWLink.reminders) { HWReminderLocked(state: state) }
        } else if let next = state.nextReminder {
            Link(destination: HWLink.reminders) {
                HWReminderRow(
                    reminder: next,
                    done: state.doneReminderIds.contains(next.id),
                    extra: max(0, state.todayReminders.count - 1)
                )
            }
        }
    }

    @ViewBuilder
    private func waterButton(_ s: HomeWidgetSnapshot) -> some View {
        #if canImport(AppIntents)
        if #available(iOS 17.0, *) {
            Button(intent: AddWaterIntent()) {
                Label("\(s.glassMl) ml", systemImage: "drop.fill")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(.white)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 4)
                    .background(Capsule().fill(HW.surface))
            }
            .buttonStyle(.plain)
        }
        #endif
    }

    private func column<Top: View>(_ caption: String, @ViewBuilder top: () -> Top) -> some View {
        VStack(spacing: 3) {
            top()
            Text(caption)
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(HW.secondary)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity)
    }
}

struct DailyGoalsWidget: Widget {
    let kind = "ABDailyGoals"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HomeWidgetProvider()) { entry in
            DailyGoalsView(state: entry.state).hwBackgroundFor(entry)
        }
        .configurationDisplayName(HWFallback.t("Metas de hoje", "Metas de hoje", "Today's goals"))
        .description(HWFallback.t("Treino, água e sequência num relance.", "Treino, água e sequência num relance.", "Workout, water and streak at a glance."))
        .supportedFamilies([.systemMedium])
    }
}

// MARK: - Lembretes (conteúdo PRO; no grátis mostra o convite)

struct RemindersView: View {
    @Environment(\.widgetFamily) private var family
    let state: HomeWidgetState

    var body: some View {
        Group {
            if state.snapshot == nil {
                HWEmpty()
            } else if !state.isPro {
                locked
            } else {
                list
            }
        }
        .widgetURL(HWLink.reminders)
    }

    private let maxRows = 3

    private var header: some View {
        HStack(spacing: 6) {
            Image(systemName: "bell.fill")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(.white)
            HWEyebrow(text: state.remindersLabel(\.reminders, HWFallback.reminders))
            Spacer(minLength: 0)
            if !state.todayReminders.isEmpty {
                Text("\(state.todayReminders.filter { state.doneReminderIds.contains($0.id) }.count)/\(state.todayReminders.count)")
                    .font(.system(size: 11, weight: .semibold))
                    .monospacedDigit()
                    .foregroundStyle(HW.secondary)
            }
        }
    }

    private var list: some View {
        VStack(alignment: .leading, spacing: family == .systemSmall ? 8 : 9) {
            header
            if state.todayReminders.isEmpty {
                Spacer(minLength: 0)
                Text(state.remindersLabel(\.remindersEmpty, HWFallback.remindersEmpty))
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(HW.secondary)
                Spacer(minLength: 0)
            } else {
                ForEach(Array(state.todayReminders.prefix(maxRows)), id: \.id) { r in
                    if family == .systemSmall {
                        HStack(spacing: 7) {
                            HWReminderCheck(reminder: r, done: state.doneReminderIds.contains(r.id), size: 18)
                            Text(r.text)
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(state.doneReminderIds.contains(r.id) ? HW.secondary : .white)
                                .strikethrough(state.doneReminderIds.contains(r.id), color: HW.secondary)
                                .lineLimit(1)
                        }
                    } else {
                        HWReminderRow(reminder: r, done: state.doneReminderIds.contains(r.id))
                    }
                }
                Spacer(minLength: 0)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private var locked: some View {
        VStack(alignment: .leading, spacing: 6) {
            header
            Spacer(minLength: 0)
            HStack(spacing: 6) {
                Image(systemName: "lock.fill")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(HW.pro)
                Text(state.remindersLabel(\.remindersLocked, HWFallback.remindersLocked))
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
            Text(state.remindersLabel(\.remindersLockedHint, HWFallback.remindersLockedHint))
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(HW.secondary)
                .lineLimit(3)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

struct RemindersWidget: Widget {
    let kind = "ABReminders"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HomeWidgetProvider()) { entry in
            RemindersView(state: entry.state).hwBackgroundFor(entry)
        }
        .configurationDisplayName(HWFallback.t("Lembretes", "Lembretes", "Reminders"))
        .description(HWFallback.t("Os teus lembretes de hoje, com um toque para marcar feito.", "Seus lembretes de hoje, com um toque para marcar feito.", "Today's reminders, one tap to mark done."))
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

// MARK: - Fundo por família

private struct HWBackgroundModifier: ViewModifier {
    @Environment(\.widgetFamily) private var family
    func body(content: Content) -> some View {
        switch family {
        case .accessoryCircular, .accessoryRectangular, .accessoryInline:
            content.hwAccessoryBackground()
        default:
            content.hwBackground()
        }
    }
}

extension View {
    func hwBackgroundFor(_ entry: HomeWidgetEntry) -> some View {
        modifier(HWBackgroundModifier())
    }
}
