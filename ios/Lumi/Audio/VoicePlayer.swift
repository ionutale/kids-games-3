import AVFoundation
import Foundation
import os.log

/// The small surface of `AVAudioPlayer` the voice player needs, so tests can
/// observe requests without starting real audio.
@MainActor
protocol VoiceAudioPlaying: AnyObject {
    var isPlaying: Bool { get }
    func prepareToPlay() -> Bool
    func play() -> Bool
    func stop()
}

extension AVAudioPlayer: VoiceAudioPlaying {}

/// Plays one bundled voice clip at a time, in the selected language.
///
/// The manifest is the only source of clips: a key that has no entry for the
/// requested locale (or whose file is missing from the bundle) is silence, never
/// a fallback to another language. Muting stops the current clip, and a route
/// change (headphones unplugged, speaker change) stops it too.
@MainActor
final class VoicePlayer {
    typealias PlayerFactory = (URL) throws -> any VoiceAudioPlaying

    private static let logger = Logger(subsystem: "com.aiu-media.lumi", category: "Voice")

    private let manifest: VoiceManifest?
    private let bundle: Bundle
    private let resourceRoot: URL?
    private let notificationCenter: NotificationCenter
    private let playerFactory: PlayerFactory
    /// When set, the shared audio session owns mute, background and interruption
    /// policy; the player still keeps its own route-change observer for tests and
    /// for callers that use a standalone player.
    private let audioSession: AudioSession?

    /// The mute value used when no shared session is injected.
    private var localMuted = false

    private var player: (any VoiceAudioPlaying)?
    /// The observer token is only touched from the main actor and in `deinit`,
    /// after the player is no longer reachable, so the unchecked annotation is
    /// safe and lets `deinit` unregister without a nonisolated access error.
    nonisolated(unsafe) private var routeChangeObserver: NSObjectProtocol?

    /// The language `play(key:)` uses. Changing it stops the current clip.
    var locale: String {
        didSet {
            if oldValue != locale { stop() }
        }
    }

    /// Muting stops the current clip and makes further `play` calls silent.
    ///
    /// With a shared session this reads and writes the session's master mute, so
    /// the voice, music and effects stay in sync. Without one it is a local
    /// switch, which keeps standalone players simple.
    var isMuted: Bool {
        get { audioSession?.isMuted ?? localMuted }
        set {
            if let audioSession {
                audioSession.setMuted(newValue)
                if newValue { stop() }
            } else {
                guard localMuted != newValue else { return }
                localMuted = newValue
                if newValue { stop() }
            }
        }
    }

    private(set) var currentEntry: VoiceManifest.Entry?
    private(set) var currentFileURL: URL?

    /// True while a clip is actually playing. Reading through the player means a
    /// naturally finished clip clears this without a delegate callback.
    var isPlaying: Bool {
        player?.isPlaying ?? false
    }

    init(
        manifest: VoiceManifest?,
        locale: String = VoiceManifest.defaultLocale,
        bundle: Bundle = .main,
        resourceRoot: URL? = nil,
        notificationCenter: NotificationCenter = .default,
        playerFactory: @escaping PlayerFactory = { url in
            try AVAudioPlayer(contentsOf: url)
        },
        audioSession: AudioSession? = nil
    ) {
        self.manifest = manifest
        self.locale = locale
        self.bundle = bundle
        self.resourceRoot = resourceRoot
        self.notificationCenter = notificationCenter
        self.playerFactory = playerFactory
        self.audioSession = audioSession

        routeChangeObserver = notificationCenter.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: nil,
            queue: nil
        ) { [weak self] _ in
            Task { @MainActor [weak self] in
                self?.stop()
            }
        }

        // The closure captures self weakly, so the session does not keep the
        // player alive; no token cleanup is needed in deinit.
        audioSession?.observe { [weak self] event in
            guard let self else { return }
            switch event {
            case let .muteChanged(muted):
                if muted { self.stop() }
            case .interruptionBegan, .enteredBackground, .routeChanged:
                self.stop()
            case .interruptionEnded, .enteredForeground:
                break
            }
        }
    }

    /// Loads the bundled manifest; a missing or broken manifest leaves the
    /// player silent instead of failing app startup.
    ///
    /// This is the app-facing initializer, so it joins the process-wide session
    /// by default. The manifest initializer keeps `nil` so isolated tests never
    /// touch the real audio session.
    convenience init(
        locale: String = VoiceManifest.defaultLocale,
        bundle: Bundle = .main,
        notificationCenter: NotificationCenter = .default,
        audioSession: AudioSession? = .shared
    ) {
        let manifest: VoiceManifest?
        do {
            manifest = try VoiceManifest.load(bundle: bundle)
        } catch {
            Self.logger.error("voice manifest unavailable: \(error.localizedDescription, privacy: .public)")
            manifest = nil
        }
        self.init(
            manifest: manifest,
            locale: locale,
            bundle: bundle,
            notificationCenter: notificationCenter,
            audioSession: audioSession
        )
    }

    deinit {
        if let routeChangeObserver {
            notificationCenter.removeObserver(routeChangeObserver)
        }
    }

    /// Plays `key` in the player's current locale.
    @discardableResult
    func play(key: String) -> Bool {
        play(key: key, locale: locale)
    }

    /// Plays `key` in `locale`. Returns false (and stays silent) when muted, when
    /// the locale has no clip, or when the file cannot be played.
    @discardableResult
    func play(key: String, locale: String) -> Bool {
        stop()

        guard !isMuted else { return false }
        guard let entry = manifest?.entry(key: key, locale: locale) else {
            Self.logger.debug("no voice clip for \(key, privacy: .public) in \(locale, privacy: .public)")
            return false
        }
        guard let url = clipURL(for: entry), FileManager.default.fileExists(atPath: url.path) else {
            Self.logger.error("voice clip file missing: \(entry.file, privacy: .public)")
            return false
        }

        if let audioSession {
            guard
                !audioSession.isInBackground,
                !audioSession.isInterrupted,
                audioSession.start()
            else { return false }
        }

        do {
            let next = try playerFactory(url)
            guard next.prepareToPlay(), next.play() else {
                Self.logger.error("voice clip did not start: \(entry.file, privacy: .public)")
                return false
            }
            player = next
            currentEntry = entry
            currentFileURL = url
            return true
        } catch {
            Self.logger.error(
                "voice clip could not load \(entry.file, privacy: .public): \(error.localizedDescription, privacy: .public)"
            )
            return false
        }
    }

    /// Stops the current clip and clears it; safe to call when already stopped.
    func stop() {
        player?.stop()
        player = nil
        currentEntry = nil
        currentFileURL = nil
    }

    private func clipURL(for entry: VoiceManifest.Entry) -> URL? {
        if let resourceRoot {
            return resourceRoot.appendingPathComponent(entry.file)
        }
        return manifest?.fileURL(for: entry, bundle: bundle)
    }
}
