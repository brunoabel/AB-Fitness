import Foundation
import Capacitor

#if canImport(HealthKit)
import HealthKit
#endif

@objc(AppleHealthPlugin)
public final class AppleHealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppleHealthPlugin"
    public let jsName = "AppleHealth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAuthorization", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readBiometrics", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveWorkout", returnType: CAPPluginReturnPromise)
    ]

    #if canImport(HealthKit)
    private let store = HKHealthStore()
    #endif

    @objc public func isAvailable(_ call: CAPPluginCall) {
        #if canImport(HealthKit)
        call.resolve(["available": HKHealthStore.isHealthDataAvailable() && Self.hasHealthKitEntitlement()])
        #else
        call.resolve(["available": false])
        #endif
    }

    @objc public func requestAuthorization(_ call: CAPPluginCall) {
        #if canImport(HealthKit)
        guard HKHealthStore.isHealthDataAvailable() else {
            call.resolve(["authorized": false, "error": "HealthKit indisponível neste dispositivo."])
            return
        }
        guard Self.hasHealthKitEntitlement() else {
            call.resolve(["authorized": false, "error": "Apple Health requer conta Apple Developer paga (build de produção)."])
            return
        }

        let readTypes = Self.readObjectTypes()
        let writeTypes = Self.writeSampleTypes()

        store.requestAuthorization(toShare: writeTypes, read: readTypes) { success, error in
            if let error {
                call.resolve(["authorized": false, "error": error.localizedDescription])
            } else {
                call.resolve(["authorized": success])
            }
        }
        #else
        call.resolve(["authorized": false, "error": "HealthKit não suportado."])
        #endif
    }

    @objc public func readBiometrics(_ call: CAPPluginCall) {
        #if canImport(HealthKit)
        guard HKHealthStore.isHealthDataAvailable(), Self.hasHealthKitEntitlement() else {
            call.resolve([:])
            return
        }

        let now = Date()
        let lock = NSLock()
        var result: [String: Any] = [:]
        let group = DispatchGroup()

        let setValue: (String, Any) -> Void = { key, value in
            lock.lock()
            result[key] = value
            lock.unlock()
        }

        // 1. Sono da última noite (18:00 de ontem até ao meio-dia de hoje, com merge de intervalos sobrepostos)
        if let sleepType = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) {
            group.enter()
            let cal = Calendar.current
            let startOfToday = cal.startOfDay(for: now)
            let windowStart = cal.date(byAdding: .hour, value: -6, to: startOfToday) ?? now.addingTimeInterval(-18 * 3600)
            let noonToday = cal.date(byAdding: .hour, value: 12, to: startOfToday) ?? now
            let windowEnd = min(now, noonToday)
            let predicate = HKQuery.predicateForSamples(withStart: windowStart, end: windowEnd, options: [])
            let sort = [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]
            let query = HKSampleQuery(
                sampleType: sleepType,
                predicate: predicate,
                limit: HKObjectQueryNoLimit,
                sortDescriptors: sort
            ) { _, samples, _ in
                defer { group.leave() }
                guard let categorySamples = samples as? [HKCategorySample], !categorySamples.isEmpty else { return }
                let seconds = Self.computeSleepDurationSeconds(samples: categorySamples, windowStart: windowStart, windowEnd: windowEnd)
                if seconds > 0 {
                    setValue("sleepDurationSeconds", seconds)
                }
            }
            store.execute(query)
        }

        // 2. HRV SDNN (últimas 48h, ms)
        if let hrvType = HKObjectType.quantityType(forIdentifier: .heartRateVariabilitySDNN) {
            group.enter()
            fetchLatestQuantity(
                type: hrvType,
                unit: HKUnit.secondUnit(with: .milli),
                since: now.addingTimeInterval(-48 * 3600),
                until: now
            ) { val in
                if let val {
                    setValue("hrvMs", (val * 10).rounded() / 10)
                }
                group.leave()
            }
        }

        // 3. Frequência cardíaca em repouso (últimas 48h, bpm)
        if let rhrType = HKObjectType.quantityType(forIdentifier: .restingHeartRate) {
            group.enter()
            fetchLatestQuantity(
                type: rhrType,
                unit: HKUnit.count().unitDivided(by: .minute()),
                since: now.addingTimeInterval(-48 * 3600),
                until: now
            ) { val in
                if let val {
                    setValue("restingHrBpm", val.rounded())
                }
                group.leave()
            }
        }

        // 4. Peso corporal (últimos 30 dias, kg)
        if let weightType = HKObjectType.quantityType(forIdentifier: .bodyMass) {
            group.enter()
            fetchLatestQuantity(
                type: weightType,
                unit: HKUnit.gramUnit(with: .kilo),
                since: now.addingTimeInterval(-30 * 24 * 3600),
                until: now
            ) { val in
                if let val {
                    setValue("weightKg", (val * 10).rounded() / 10)
                }
                group.leave()
            }
        }

        // 5. Passos acumulados hoje
        if let stepType = HKObjectType.quantityType(forIdentifier: .stepCount) {
            group.enter()
            let startOfDay = Calendar.current.startOfDay(for: now)
            let predicate = HKQuery.predicateForSamples(withStart: startOfDay, end: now, options: .strictStartDate)
            let statsQuery = HKStatisticsQuery(
                quantityType: stepType,
                quantitySamplePredicate: predicate,
                options: .cumulativeSum
            ) { _, stats, _ in
                defer { group.leave() }
                if let sum = stats?.sumQuantity() {
                    let steps = Int(sum.doubleValue(for: HKUnit.count()).rounded())
                    if steps > 0 {
                        setValue("steps", steps)
                    }
                }
            }
            store.execute(statsQuery)
        }

        group.notify(queue: .main) {
            lock.lock()
            let snapshot = result
            lock.unlock()
            call.resolve(snapshot)
        }
        #else
        call.resolve([:])
        #endif
    }

    @objc public func saveWorkout(_ call: CAPPluginCall) {
        #if canImport(HealthKit)
        guard HKHealthStore.isHealthDataAvailable() else {
            call.resolve(["saved": false, "error": "HealthKit indisponível."])
            return
        }
        guard Self.hasHealthKitEntitlement() else {
            call.resolve(["saved": false, "error": "HealthKit indisponível nesta compilação."])
            return
        }

        let sportType = call.getString("sportType") ?? "WeightTraining"
        let elapsedSeconds = max(1.0, call.getDouble("elapsedSeconds") ?? 60.0)
        let startDate = Self.parseIsoDate(call.getString("startDateIso")) ?? Date().addingTimeInterval(-elapsedSeconds)
        let parsedEnd = Self.parseIsoDate(call.getString("endDateIso"))
        let endDate = (parsedEnd != nil && parsedEnd! > startDate) ? parsedEnd! : startDate.addingTimeInterval(elapsedSeconds)
        let distanceMeters = call.getDouble("distanceMeters") ?? 0
        let calories = call.getDouble("calories") ?? 0

        let config = HKWorkoutConfiguration()
        if sportType == "Run" {
            config.activityType = .running
            config.locationType = .outdoor
        } else {
            config.activityType = .traditionalStrengthTraining
            config.locationType = .indoor
        }

        let builder = HKWorkoutBuilder(healthStore: store, configuration: config, device: .local())
        builder.beginCollection(withStart: startDate) { started, startError in
            guard started else {
                call.resolve(["saved": false, "error": startError?.localizedDescription ?? "Falha ao iniciar registo."])
                return
            }

            var samples: [HKSample] = []
            if config.activityType == .running,
               distanceMeters > 0,
               let distType = HKObjectType.quantityType(forIdentifier: .distanceWalkingRunning) {
                let distQty = HKQuantity(unit: .meter(), doubleValue: distanceMeters)
                samples.append(HKQuantitySample(type: distType, quantity: distQty, start: startDate, end: endDate))
            }
            if calories > 0,
               let energyType = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned) {
                let energyQty = HKQuantity(unit: .kilocalorie(), doubleValue: calories)
                samples.append(HKQuantitySample(type: energyType, quantity: energyQty, start: startDate, end: endDate))
            }

            let finalize: () -> Void = {
                builder.endCollection(withEnd: endDate) { ended, endError in
                    guard ended else {
                        call.resolve(["saved": false, "error": endError?.localizedDescription ?? "Falha ao fechar registo."])
                        return
                    }
                    builder.finishWorkout { workout, finishError in
                        if let finishError {
                            call.resolve(["saved": false, "error": finishError.localizedDescription])
                        } else {
                            call.resolve(["saved": workout != nil])
                        }
                    }
                }
            }

            if samples.isEmpty {
                finalize()
            } else {
                builder.add(samples) { added, addError in
                    guard added else {
                        builder.discardWorkout()
                        call.reject(addError?.localizedDescription ?? "Falha ao adicionar amostras ao treino.")
                        return
                    }
                    finalize()
                }
            }
        }
        #else
        call.resolve(["saved": false, "error": "HealthKit não suportado."])
        #endif
    }

    #if canImport(HealthKit)
    private func fetchLatestQuantity(
        type: HKQuantityType,
        unit: HKUnit,
        since: Date,
        until: Date,
        completion: @escaping (Double?) -> Void
    ) {
        let predicate = HKQuery.predicateForSamples(withStart: since, end: until, options: [])
        let sort = [NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)]
        let query = HKSampleQuery(sampleType: type, predicate: predicate, limit: 1, sortDescriptors: sort) { _, samples, _ in
            guard let sample = samples?.first as? HKQuantitySample else {
                completion(nil)
                return
            }
            completion(sample.quantity.doubleValue(for: unit))
        }
        store.execute(query)
    }

    private static func computeSleepDurationSeconds(samples: [HKCategorySample], windowStart: Date, windowEnd: Date) -> Int {
        let asleepRawValues: Set<Int>
        if #available(iOS 16.0, *) {
            asleepRawValues = [
                HKCategoryValueSleepAnalysis.asleepUnspecified.rawValue,
                HKCategoryValueSleepAnalysis.asleepCore.rawValue,
                HKCategoryValueSleepAnalysis.asleepDeep.rawValue,
                HKCategoryValueSleepAnalysis.asleepREM.rawValue
            ]
        } else {
            asleepRawValues = [HKCategoryValueSleepAnalysis.asleep.rawValue]
        }

        let asleepSamples = samples.filter { asleepRawValues.contains($0.value) }
        let selected = asleepSamples.isEmpty
            ? samples.filter { $0.value == HKCategoryValueSleepAnalysis.inBed.rawValue }
            : asleepSamples

        let intervals: [(Date, Date)] = selected
            .compactMap { sample in
                let start = max(sample.startDate, windowStart)
                let end = min(sample.endDate, windowEnd)
                return end > start ? (start, end) : nil
            }
            .sorted { $0.0 < $1.0 }

        guard !intervals.isEmpty else { return 0 }

        var merged: [(Date, Date)] = [intervals[0]]
        for (start, end) in intervals.dropFirst() {
            let lastIdx = merged.count - 1
            if start <= merged[lastIdx].1 {
                merged[lastIdx].1 = max(merged[lastIdx].1, end)
            } else {
                merged.append((start, end))
            }
        }

        let total = merged.reduce(0.0) { acc, span in
            acc + span.1.timeIntervalSince(span.0)
        }
        return Int(total.rounded())
    }

    private static func readObjectTypes() -> Set<HKObjectType> {
        var types = Set<HKObjectType>()
        let quantityIds: [HKQuantityTypeIdentifier] = [
            .heartRateVariabilitySDNN,
            .restingHeartRate,
            .bodyMass,
            .stepCount
        ]
        for id in quantityIds {
            if let t = HKObjectType.quantityType(forIdentifier: id) {
                types.insert(t)
            }
        }
        if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) {
            types.insert(sleep)
        }
        return types
    }

    private static func writeSampleTypes() -> Set<HKSampleType> {
        var types = Set<HKSampleType>()
        types.insert(HKObjectType.workoutType())
        if let energy = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned) {
            types.insert(energy)
        }
        if let distance = HKObjectType.quantityType(forIdentifier: .distanceWalkingRunning) {
            types.insert(distance)
        }
        return types
    }

    private static func hasHealthKitEntitlement() -> Bool {
        #if targetEnvironment(simulator)
        return true
        #else
        guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
              let data = try? Data(contentsOf: url),
              let text = String(data: data, encoding: .isoLatin1) else {
            #if DEBUG
            return false
            #else
            return true
            #endif
        }
        return text.contains("com.apple.developer.healthkit")
        #endif
    }

    private static func parseIsoDate(_ raw: String?) -> Date? {
        guard let raw, !raw.isEmpty else { return nil }
        let frac = ISO8601DateFormatter()
        frac.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = frac.date(from: raw) { return d }
        let std = ISO8601DateFormatter()
        std.formatOptions = [.withInternetDateTime]
        return std.date(from: raw)
    }
    #endif
}
