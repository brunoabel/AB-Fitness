import Foundation

/// Texto nativo no idioma da app: o que a app gravou no resumo (inclui a escolha manual) ou, sem resumo, o do telefone.
/// Mesma regra da app: pt-BR -> Brasil, outro pt -> Portugal, resto -> inglês.
enum ABText {
    static var lang: String {
        if let saved = HomeWidgetStore.loadSnapshot()?.locale, ["pt-PT", "pt-BR", "en"].contains(saved) { return saved }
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
}

/// Resumo que a app grava no App Group para os widgets do ecrã inicial e do ecrã bloqueado.
/// A app (JS, src/platform/nativeWidgets.js) envia o JSON já traduzido; os widgets só leem.
public enum HomeWidgetStore {
    public static let appGroup = "group.app.abfitness"
    static let snapshotKey = "ab_widget_snapshot_v1"
    static let pendingWaterKey = "ab_widget_pending_water_v1"
    static let pendingRemindersKey = "ab_widget_pending_reminders_v1"

    static var defaults: UserDefaults? { UserDefaults(suiteName: appGroup) }

    public static func saveSnapshotJSON(_ json: String) -> Bool {
        guard let data = json.data(using: .utf8),
              (try? JSONDecoder().decode(HomeWidgetSnapshot.self, from: data)) != nil,
              let defaults else { return false }
        defaults.set(data, forKey: snapshotKey)
        return true
    }

    public static func loadSnapshot() -> HomeWidgetSnapshot? {
        guard let data = defaults?.data(forKey: snapshotKey) else { return nil }
        return try? JSONDecoder().decode(HomeWidgetSnapshot.self, from: data)
    }

    static func save(_ snapshot: HomeWidgetSnapshot) {
        guard let data = try? JSONEncoder().encode(snapshot) else { return }
        defaults?.set(data, forKey: snapshotKey)
    }

    /// Água somada no widget (botão do iOS 17) que a app ainda não registou. Só vale no próprio dia.
    public static func addPendingWater(ml: Int, dayKey: String) {
        guard let defaults else { return }
        var pending = defaults.dictionary(forKey: pendingWaterKey) ?? [:]
        let sameDay = (pending["dayKey"] as? String) == dayKey
        let current = sameDay ? (pending["ml"] as? Int ?? 0) : 0
        pending = ["dayKey": dayKey, "ml": current + ml]
        defaults.set(pending, forKey: pendingWaterKey)
    }

    /// Devolve e limpa a água pendente; a app soma-a ao registo de hoje.
    public static func consumePendingWater() -> (dayKey: String, ml: Int)? {
        guard let defaults, let pending = defaults.dictionary(forKey: pendingWaterKey) else { return nil }
        defaults.removeObject(forKey: pendingWaterKey)
        guard let dayKey = pending["dayKey"] as? String, let ml = pending["ml"] as? Int, ml > 0 else { return nil }
        return (dayKey, ml)
    }

    /// Soma a água no resumo guardado para o widget refletir o toque logo, antes de a app abrir.
    public static func applyWaterLocally(ml: Int, dayKey: String) {
        guard var snapshot = loadSnapshot() else { return }
        if (snapshot.waterDayKey ?? snapshot.dayKey) != dayKey {
            snapshot.water.consumedMl = 0
        }
        snapshot.waterDayKey = dayKey
        snapshot.water.consumedMl += ml
        save(snapshot)
    }

    /// Marca ou desmarca um lembrete no resumo (o widget redesenha logo) e guarda a operação para a app.
    /// Devolve o estado novo.
    @discardableResult
    public static func toggleReminder(id: String, dayKey: String) -> Bool {
        guard var snapshot = loadSnapshot() else { return false }
        var done = snapshot.remindersDone ?? .init(dayKey: dayKey, ids: [])
        if done.dayKey != dayKey { done = .init(dayKey: dayKey, ids: []) }
        let nowDone: Bool
        if let idx = done.ids.firstIndex(of: id) {
            done.ids.remove(at: idx)
            nowDone = false
        } else {
            done.ids.append(id)
            nowDone = true
        }
        snapshot.remindersDone = done
        save(snapshot)

        if let defaults {
            var ops = defaults.array(forKey: pendingRemindersKey) as? [[String: Any]] ?? []
            ops.append(["id": id, "dayKey": dayKey, "done": nowDone])
            defaults.set(Array(ops.suffix(50)), forKey: pendingRemindersKey)
        }
        return nowDone
    }

    /// Devolve e limpa as marcações feitas no widget, pela ordem em que aconteceram.
    public static func consumePendingReminders() -> [[String: Any]] {
        guard let defaults else { return [] }
        let ops = defaults.array(forKey: pendingRemindersKey) as? [[String: Any]] ?? []
        defaults.removeObject(forKey: pendingRemindersKey)
        return ops
    }

    /// Chave do dia local no formato da app (AAAA-MM-DD).
    public static func dayKey(for date: Date) -> String {
        let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
}

public struct HomeWidgetSnapshot: Codable {
    public struct Day: Codable {
        public var dayId: Int
        public var title: String
        public var subtitle: String
        public var exercises: Int
        public var minutes: Int
        public var rest: Bool
    }

    public struct Run: Codable {
        public var weekKm: Double
        public var goalKm: Double
        public var runs: Int
    }

    public struct Water: Codable {
        public var consumedMl: Int
        public var targetMl: Int
    }

    public struct Streak: Codable {
        public var days: Int
        /// O dia do resumo já está garantido (treinou ou é descanso).
        public var secured: Bool
    }

    public struct Reminder: Codable {
        public var id: String
        public var text: String
        public var hour: Int
        public var minute: Int
        public var days: [Int]

        public var time: String { String(format: "%02d:%02d", hour, minute) }
    }

    public struct RemindersDone: Codable {
        public var dayKey: String
        public var ids: [String]
    }

    public struct Labels: Codable {
        public var workoutToday: String
        public var rest: String
        public var tomorrow: String
        public var done: String
        public var pending: String
        public var exercises: String
        public var weekRun: String
        public var kmLeft: String
        public var goalReached: String
        public var water: String
        public var streak: String
        public var day: String
        public var days: String
        public var goals: String
        public var workout: String
        public var reminders: String?
        public var remindersEmpty: String?
        public var remindersLocked: String?
        public var remindersLockedHint: String?
    }

    public var v: Int
    public var locale: String
    public var dayKey: String
    public var weekStart: String
    public var glassMl: Int
    public var week: [Day]
    public var nextWeek: [Day]
    public var doneToday: Bool
    public var run: Run
    public var water: Water
    /// Dia a que a água se refere (o botão do widget pode somar num dia em que a app ainda não abriu).
    public var waterDayKey: String?
    public var streak: Streak
    public var isPro: Bool?
    public var reminders: [Reminder]?
    public var remindersDone: RemindersDone?
    public var labels: Labels
}
