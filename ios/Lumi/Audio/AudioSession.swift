import AVFoundation
import Foundation
import UIKit
import os.log

/// The small part of `AVAudioSession` the app configures and activates.
///
/// It is a protocol so tests can observe category setup, activation and
/// deactivation without touching the simulator's real audio hardware.
@MainActor
protocol AudioSessionControlling: AnyObject {
    /// Applies the shared category, mode and options.
    func configure() throws
    /// Activates or deactivates the session.
    func setActive(_ active: Bool) throws
}

/// The real `AVAudioSession`.
///
/// `.ambient` mixes with whatever else is playing and, importantly, obeys the
/// silent switch, so a child with the ringer off gets silence from Lumi too.
@MainActor
final class SystemAudioSessionController: AudioSessionControlling {
    private let session: AVAudioSession

    init(session: AVAudioSession = .sharedInstance()) {
        self.session = session
    }

    func configure() throws {
        try session.setCategory(.ambient, mode: .default, options: [.mixWithOthers])
    }

    func setActive(_ active: Bool) throws {
        try session.setActive(
            active,
            options: active ? [] : [.notifyOthersOnDeactivation]
        )
    }
}

/// The app's single source of truth for audio configuration, mute and
/// interruptions.
///
/// Voice, music and sound effects all observe one `AudioSession`, so a mute
/// switch or a phone call stops every sound together instead of each player
/// inventing its own policy. `MusicPlayer` and `SfxPlayer` only render; the
/// session owns when audio is allowed to play.
@MainActor
final class AudioSession {
    /// A change every player should react to.
    enum Event: Equatable {
        case muteChanged(Bool)
        case interruptionBegan
        case interruptionEnded(shouldResume: Bool)
        case routeChanged
        case enteredBackground
        case enteredForeground
    }

    typealias Observer = @MainActor (Event) -> Void

    /// The process-wide session used by `AudioEngine` and the voice player.
    static let shared = AudioSession()

    private static let logger = Logger(subsystem: "com.aiu-media.lumi", category: "AudioSession")

    private let controller: any AudioSessionControlling
    private let notificationCenter: NotificationCenter
    private var observers: [UUID: Observer] = [:]
    /// Observers are only touched on the main actor; `nonisolated(unsafe)` lets
    /// `deinit` unregister them without a nonisolated access error.
    nonisolated(unsafe) private var notificationTokens: [NSObjectProtocol] = []

    private var isConfigured = false

    private(set) var isMuted = false
    private(set) var isActive = false
    private(set) var isInBackground = false
    private(set) var isInterrupted = false

    /// Whether playback may start right now. Muting is part of this so callers
    /// cannot accidentally begin a sound the user asked to silence.
    var canPlay: Bool {
        isActive && !isMuted && !isInBackground && !isInterrupted
    }

    init(
        controller: any AudioSessionControlling = SystemAudioSessionController(),
        notificationCenter: NotificationCenter = .default,
        observeApplication: Bool = true
    ) {
        self.controller = controller
        self.notificationCenter = notificationCenter

        let interruptionToken = notificationCenter.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: nil,
            queue: nil
        ) { [weak self] notification in
            let rawType = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
            let rawOptions = notification.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt
            Task { @MainActor [weak self] in
                self?.handleInterruption(typeRaw: rawType, optionsRaw: rawOptions)
            }
        }
        notificationTokens.append(interruptionToken)

        let routeToken = notificationCenter.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: nil,
            queue: nil
        ) { [weak self] _ in
            Task { @MainActor [weak self] in
                self?.notify(.routeChanged)
            }
        }
        notificationTokens.append(routeToken)

        if observeApplication {
            let backgroundToken = notificationCenter.addObserver(
                forName: UIApplication.didEnterBackgroundNotification,
                object: nil,
                queue: nil
            ) { [weak self] _ in
                Task { @MainActor [weak self] in
                    self?.enterBackground()
                }
            }
            notificationTokens.append(backgroundToken)

            let foregroundToken = notificationCenter.addObserver(
                forName: UIApplication.willEnterForegroundNotification,
                object: nil,
                queue: nil
            ) { [weak self] _ in
                Task { @MainActor [weak self] in
                    self?.enterForeground()
                }
            }
            notificationTokens.append(foregroundToken)
        }
    }

    deinit {
        for token in notificationTokens {
            notificationCenter.removeObserver(token)
        }
    }

    // MARK: - Category and activation

    /// Configures the category once and (re)activates the session.
    @discardableResult
    func start() -> Bool {
        do {
            if !isConfigured {
                try controller.configure()
                isConfigured = true
            }
            try controller.setActive(true)
            isActive = true
            return true
        } catch {
            Self.logger.error("audio session could not start: \(error.localizedDescription, privacy: .public)")
            isActive = false
            return false
        }
    }

    /// Deactivates the session and lets other apps resume their audio.
    func stop() {
        guard isActive else { return }
        do {
            try controller.setActive(false)
        } catch {
            Self.logger.error("audio session could not stop: \(error.localizedDescription, privacy: .public)")
        }
        isActive = false
    }

    // MARK: - Mute

    /// The shared master mute. Notifies every observer exactly once per change.
    func setMuted(_ muted: Bool) {
        guard isMuted != muted else { return }
        isMuted = muted
        notify(.muteChanged(muted))
    }

    // MARK: - Observers

    @discardableResult
    func observe(_ handler: @escaping Observer) -> UUID {
        let token = UUID()
        observers[token] = handler
        return token
    }

    func removeObserver(_ token: UUID) {
        observers.removeValue(forKey: token)
    }

    private func notify(_ event: Event) {
        for handler in observers.values {
            handler(event)
        }
    }

    // MARK: - System events

    private func handleInterruption(typeRaw: UInt?, optionsRaw: UInt?) {
        guard
            let typeRaw,
            let type = AVAudioSession.InterruptionType(rawValue: typeRaw)
        else { return }

        switch type {
        case .began:
            isInterrupted = true
            // The system already paused us; remember that we are no longer active.
            isActive = false
            notify(.interruptionBegan)
        case .ended:
            isInterrupted = false
            let options = AVAudioSession.InterruptionOptions(rawValue: optionsRaw ?? 0)
            notify(.interruptionEnded(shouldResume: options.contains(.shouldResume)))
        @unknown default:
            break
        }
    }

    private func enterBackground() {
        isInBackground = true
        stop()
        notify(.enteredBackground)
    }

    private func enterForeground() {
        isInBackground = false
        notify(.enteredForeground)
    }
}
