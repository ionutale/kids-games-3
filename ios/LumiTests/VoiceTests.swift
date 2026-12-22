import AVFoundation
import Foundation
import Testing
@testable import Lumi

/// Records what `VoicePlayer` asked to play without touching real audio.
@MainActor
final class FakeVoiceAudioPlayer: VoiceAudioPlaying {
    let url: URL
    private(set) var isPlaying = false
    private(set) var playCount = 0
    private(set) var stopCount = 0
    private(set) var prepareCount = 0

    init(url: URL) {
        self.url = url
    }

    func prepareToPlay() -> Bool {
        prepareCount += 1
        return true
    }

    func play() -> Bool {
        playCount += 1
        isPlaying = true
        return true
    }

    func stop() {
        stopCount += 1
        isPlaying = false
    }
}

@Suite(.serialized)
@MainActor
struct VoiceTests {
    // MARK: - Bundled manifest

    private func bundledManifest() throws -> VoiceManifest {
        try VoiceManifest.load()
    }

    @Test func manifestHas23756EntriesAnd5939PerLocale() throws {
        let manifest = try bundledManifest()
        #expect(manifest.schemaVersion == 1)
        #expect(manifest.entries.count == 23_756)

        var counts: [String: Int] = [:]
        for entry in manifest.entries {
            counts[entry.locale, default: 0] += 1
        }
        #expect(counts == ["it": 5_939, "ro": 5_939, "en": 5_939, "de": 5_939])
        #expect(Set(manifest.entries.map(\.key)).count == 5_939)
    }

    @Test func everyKeyHasAFourLocaleClipOnDisk() throws {
        let manifest = try bundledManifest()
        let fileManager = FileManager.default

        var localesByKey: [String: Set<String>] = [:]
        var missing: [String] = []
        var mismatchedFolders: [String] = []
        for entry in manifest.entries {
            localesByKey[entry.key, default: []].insert(entry.locale)

            guard let url = manifest.fileURL(for: entry) else {
                missing.append("\(entry.key): no file URL")
                continue
            }
            if !url.path.contains("/Voice/\(entry.locale)/") {
                mismatchedFolders.append("\(entry.key): \(url.path)")
            }
            guard let attributes = try? fileManager.attributesOfItem(atPath: url.path) else {
                missing.append("\(entry.key) (\(entry.locale)): \(entry.file)")
                continue
            }
            if (attributes[.size] as? NSNumber)?.intValue ?? 0 == 0 {
                missing.append("\(entry.key) (\(entry.locale)): empty \(entry.file)")
            }
        }

        #expect(missing.isEmpty, "missing clips: \(missing.prefix(10).joined(separator: ", "))")
        #expect(mismatchedFolders.isEmpty, "wrong locale folder: \(mismatchedFolders.prefix(5))")
        #expect(localesByKey.count == 5_939)
        for (key, locales) in localesByKey {
            #expect(locales == ["it", "ro", "en", "de"], "\(key) locales")
        }
    }

    @Test func keysForLocaleAreOrderedUniqueKeys() throws {
        let manifest = try bundledManifest()
        let keys = manifest.keys(for: "it")
        #expect(keys.count == 5_939)
        #expect(Set(keys).count == keys.count)
        #expect(keys.first == manifest.entries.first { $0.locale == "it" }?.key)
        #expect(manifest.keys(for: "xx").isEmpty)
    }

    // MARK: - Player

    private func makePlayerFixture() throws -> (manifest: VoiceManifest, root: URL) {
        let root = FileManager.default.temporaryDirectory
            .appendingPathComponent("lumi-voice-tests-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)

        var entries: [[String: String]] = []
        for locale in ["it", "ro", "en", "de"] {
            let relative = "Voice/\(locale)/clip.m4a"
            let file = root.appendingPathComponent(relative)
            try FileManager.default.createDirectory(
                at: file.deletingLastPathComponent(),
                withIntermediateDirectories: true
            )
            try Data(repeating: 0, count: 64).write(to: file)
            entries.append([
                "key": "greeting",
                "locale": locale,
                "text": "Ciao",
                "file": relative
            ])
        }

        let data = try JSONSerialization.data(
            withJSONObject: ["schemaVersion": 1, "entries": entries]
        )
        return (try VoiceManifest(data: data), root)
    }

    @Test func playerSelectsTheRequestedLocale() throws {
        let fixture = try makePlayerFixture()
        var made: [FakeVoiceAudioPlayer] = []
        let player = VoicePlayer(
            manifest: fixture.manifest,
            resourceRoot: fixture.root,
            notificationCenter: NotificationCenter(),
            playerFactory: { url in
                let fake = FakeVoiceAudioPlayer(url: url)
                made.append(fake)
                return fake
            }
        )

        #expect(player.play(key: "greeting", locale: "it"))
        #expect(player.currentEntry?.locale == "it")
        #expect(made.last?.url.path.hasSuffix("/Voice/it/clip.m4a") == true)

        #expect(player.play(key: "greeting", locale: "ro"))
        #expect(player.currentEntry?.locale == "ro")
        #expect(made.last?.url.path.hasSuffix("/Voice/ro/clip.m4a") == true)
        #expect(made.count == 2)
        #expect(made[0].stopCount == 1, "the previous clip stops before the next one starts")

        player.locale = "de"
        #expect(player.play(key: "greeting"))
        #expect(player.currentEntry?.locale == "de")
        #expect(made.last?.url.path.hasSuffix("/Voice/de/clip.m4a") == true)
    }

    @Test func missingClipIsSilenceAndNeverFallsBack() throws {
        let fixture = try makePlayerFixture()
        var made = 0
        let player = VoicePlayer(
            manifest: fixture.manifest,
            resourceRoot: fixture.root,
            notificationCenter: NotificationCenter(),
            playerFactory: { url in
                made += 1
                return FakeVoiceAudioPlayer(url: url)
            }
        )

        #expect(player.play(key: "does-not-exist", locale: "it") == false)
        #expect(player.isPlaying == false)
        #expect(player.currentEntry == nil)
        #expect(made == 0)

        // The key exists only for another locale: ask for a missing locale and
        // the player must stay silent instead of speaking the wrong language.
        #expect(player.play(key: "greeting", locale: "fr") == false)
        #expect(player.isPlaying == false)
        #expect(made == 0)
    }

    @Test func missingFileIsSilence() throws {
        let fixture = try makePlayerFixture()
        let missing = fixture.root.appendingPathComponent("Voice/it/clip.m4a")
        try FileManager.default.removeItem(at: missing)

        let player = VoicePlayer(
            manifest: fixture.manifest,
            resourceRoot: fixture.root,
            notificationCenter: NotificationCenter(),
            playerFactory: { url in FakeVoiceAudioPlayer(url: url) }
        )

        #expect(player.play(key: "greeting", locale: "it") == false)
        #expect(player.isPlaying == false)
    }

    @Test func muteStopsPlaybackAndSilencesFurtherRequests() throws {
        let fixture = try makePlayerFixture()
        var made: [FakeVoiceAudioPlayer] = []
        let player = VoicePlayer(
            manifest: fixture.manifest,
            resourceRoot: fixture.root,
            notificationCenter: NotificationCenter(),
            playerFactory: { url in
                let fake = FakeVoiceAudioPlayer(url: url)
                made.append(fake)
                return fake
            }
        )

        #expect(player.play(key: "greeting", locale: "en"))
        #expect(player.isPlaying)
        #expect(made[0].isPlaying)

        player.isMuted = true
        #expect(player.isPlaying == false)
        #expect(made[0].stopCount == 1)
        #expect(player.play(key: "greeting", locale: "en") == false)
        #expect(made.count == 1, "muted playback never creates a player")

        player.isMuted = false
        #expect(player.play(key: "greeting", locale: "en"))
    }

    @Test func routeChangeStopsPlayback() async throws {
        let fixture = try makePlayerFixture()
        let center = NotificationCenter()
        var made: [FakeVoiceAudioPlayer] = []
        let player = VoicePlayer(
            manifest: fixture.manifest,
            resourceRoot: fixture.root,
            notificationCenter: center,
            playerFactory: { url in
                let fake = FakeVoiceAudioPlayer(url: url)
                made.append(fake)
                return fake
            }
        )

        #expect(player.play(key: "greeting", locale: "de"))
        #expect(player.isPlaying)

        center.post(name: AVAudioSession.routeChangeNotification, object: nil)
        try await Task.sleep(for: .milliseconds(50))
        #expect(player.isPlaying == false)
        #expect(made[0].stopCount == 1)
    }

    @Test func stopClearsTheCurrentClip() throws {
        let fixture = try makePlayerFixture()
        let player = VoicePlayer(
            manifest: fixture.manifest,
            resourceRoot: fixture.root,
            notificationCenter: NotificationCenter(),
            playerFactory: { url in FakeVoiceAudioPlayer(url: url) }
        )

        #expect(player.play(key: "greeting", locale: "ro"))
        player.stop()
        #expect(player.isPlaying == false)
        #expect(player.currentEntry == nil)
        player.stop()
    }

    @Test func playerWithoutManifestIsSilent() {
        let player = VoicePlayer(
            manifest: nil,
            notificationCenter: NotificationCenter(),
            playerFactory: { url in FakeVoiceAudioPlayer(url: url) }
        )
        #expect(player.play(key: "greeting", locale: "it") == false)
        #expect(player.isPlaying == false)
    }
}
