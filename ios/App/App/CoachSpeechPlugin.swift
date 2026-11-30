import Foundation
import AVFoundation
import Capacitor

private final class SpeechCoordinator: NSObject, AVSpeechSynthesizerDelegate {
    private let synthesizer = AVSpeechSynthesizer()
    private var activeUtterance: AVSpeechUtterance?

    override init() {
        super.init()
        synthesizer.delegate = self
    }

    func speak(text: String, lang: String, rate: Float?, pitch: Float, volume: Float) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }

        DispatchQueue.main.async { [weak self] in
            guard let self else { return }

            let session = AVAudioSession.sharedInstance()
            try? session.setCategory(
                .playback,
                mode: .voicePrompt,
                options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers]
            )
            try? session.setActive(true, options: [])

            let utterance = AVSpeechUtterance(string: trimmed)
            utterance.voice = Self.bestVoice(for: lang)

            if let rate {
                utterance.rate = min(max(rate, AVSpeechUtteranceMinimumSpeechRate), AVSpeechUtteranceMaximumSpeechRate)
            } else {
                utterance.rate = 0.52
            }
            utterance.pitchMultiplier = min(max(pitch, 0.5), 2.0)
            utterance.volume = min(max(volume, 0.0), 1.0)

            // Atualizar activeUtterance antes de cancelar a fala anterior para que didCancel
            // da anterior não desative a sessão de áudio da nova fala.
            self.activeUtterance = utterance
            if self.synthesizer.isSpeaking {
                self.synthesizer.stopSpeaking(at: .immediate)
            }
            self.synthesizer.speak(utterance)
        }
    }

    func stop() {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.activeUtterance = nil
            if self.synthesizer.isSpeaking {
                self.synthesizer.stopSpeaking(at: .immediate)
            }
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { [weak self] in
            self?.deactivateIfCurrent(utterance)
        }
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { [weak self] in
            self?.deactivateIfCurrent(utterance)
        }
    }

    private func deactivateIfCurrent(_ utterance: AVSpeechUtterance) {
        guard utterance === activeUtterance else { return }
        activeUtterance = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    private static func bestVoice(for lang: String) -> AVSpeechSynthesisVoice? {
        let voices = AVSpeechSynthesisVoice.speechVoices()
        let normalized = lang.lowercased()
        let prefix = String(normalized.split(separator: "-").first ?? Substring(normalized))

        if let exact = voices
            .filter({ $0.language.lowercased() == normalized })
            .max(by: { $0.quality.rawValue < $1.quality.rawValue }) {
            return exact
        }

        if let matchingPrefix = voices
            .filter({ $0.language.lowercased().hasPrefix(prefix) })
            .max(by: { $0.quality.rawValue < $1.quality.rawValue }) {
            return matchingPrefix
        }

        return AVSpeechSynthesisVoice(language: lang)
    }
}

@objc(CoachSpeechPlugin)
public final class CoachSpeechPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CoachSpeechPlugin"
    public let jsName = "CoachSpeech"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "speak", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private let coordinator = SpeechCoordinator()

    @objc public func speak(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? ""
        let lang = call.getString("lang") ?? "pt-PT"
        let rate = call.getFloat("rate")
        let pitch = call.getFloat("pitch") ?? 1.0
        let volume = call.getFloat("volume") ?? 1.0

        coordinator.speak(text: text, lang: lang, rate: rate, pitch: pitch, volume: volume)
        call.resolve()
    }

    @objc public func stop(_ call: CAPPluginCall) {
        coordinator.stop()
        call.resolve()
    }
}
