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
    var isMuted: Bool = false {
        didSet {
            if isMuted { stop() }
        }
    }

    private(set) var isPlaying = false
    private(set) var currentEntry: VoiceManifest.Entry?
    private(set) var currentFileURL: URL?

    init(
        manifest: VoiceManifest?,
        locale: String = VoiceManifest.defaultLocale,
        bundle: Bundle = .main,
        resourceRoot: URL? = nil,
        notificationCenter: NotificationCenter = .default,
        playerFactory: @escaping PlayerFactory = { url in
            try AVAudioPlayer(contentsOf: url)
        }
    ) {
        self.manifest = manifest
        self.locale = locale
        self.bundle = bundle
        self.resourceRoot = resourceRoot
        self.notificationCenter = notificationCenter
        self.playerFactory = playerFactory

        routeChangeObserver = notificationCenter.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: nil,
            queue: nil
        ) { [weak self] _ in
            Task { @MainActor [weak self] in
                self?.stop()
            }
        }
    }

    /// Loads the bundled manifest; a missing or broken manifest leaves the
    /// player silent instead of failing app startup.
    convenience init(
        locale: String = VoiceManifest.defaultLocale,
        bundle: Bundle = .main,
        notificationCenter: NotificationCenter = .default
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
            notificationCenter: notificationCenter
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

        do {
            let next = try playerFactory(url)
            guard next.prepareToPlay(), next.play() else {
                Self.logger.error("voice clip did not start: \(entry.file, privacy: .public)")
                return false
            }
            player = next
            currentEntry = entry
            currentFileURL = url
            isPlaying = next.isPlaying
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
        isPlaying = false
    }

    private func clipURL(for entry: VoiceManifest.Entry) -> URL? {
        if let resourceRoot {
            return resourceRoot.appendingPathComponent(entry.file)
        }
        return manifest?.fileURL(for: entry, bundle: bundle)
    }
}
