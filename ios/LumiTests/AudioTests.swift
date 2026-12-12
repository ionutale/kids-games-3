import AVFoundation
import Foundation
import Testing
import UIKit
@testable import Lumi

/// Records the session configuration and activation requests instead of
/// touching the simulator's real audio session.
@MainActor
final class FakeAudioSessionController: AudioSessionControlling {
    private(set) var configureCount = 0
    private(set) var activationRequests: [Bool] = []
    private(set) var isActive = false

    var configureError: Error?
    var activationError: Error?

    func configure() throws {
        configureCount += 1
        if let configureError { throw configureError }
    }

    func setActive(_ active: Bool) throws {
        activationRequests.append(active)
        if let activationError { throw activationError }
        isActive = active
    }
}

/// Records everything the engine asks the audio graph to do, so the tests can
/// assert scheduling and mute behaviour without starting real audio.
@MainActor
final class FakeAudioGraph: AudioRendering {
    private(set) var isRunning = false
    var masterVolume: Float = 1

    private(set) var startCount = 0
    private(set) var stopCount = 0
    private(set) var musicLoops: [AudioLoop] = []
    private(set) var musicPlayCount = 0
    private(set) var stopMusicCount = 0
    private(set) var sfxBatches: [[AudioTone]] = []

    var failStart = false

    func start() throws {
        if failStart { throw AudioTestError.startFailed }
        startCount += 1
        isRunning = true
    }

    func stop() {
        stopCount += 1
        isRunning = false
    }

    func playMusic(_ loop: AudioLoop) {
        musicLoops.append(loop)
        musicPlayCount += 1
    }

    func stopMusic() {
        stopMusicCount += 1
    }

    func playSfx(_ tones: [AudioTone]) {
        sfxBatches.append(tones)
    }

    func stopAll() {
        isRunning = false
    }
}

enum AudioTestError: Error {
    case startFailed
}

/// Records voice playback without creating an `AVAudioPlayer`.
@MainActor
final class FakeSessionVoicePlayer: VoiceAudioPlaying {
    let url: URL
    private(set) var isPlaying = false
    private(set) var stopCount = 0

    init(url: URL) {
        self.url = url
    }

    func prepareToPlay() -> Bool { true }

    func play() -> Bool {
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
struct AudioTests {
    private func makeEngine() -> (
        engine: AudioEngine,
        session: AudioSession,
        controller: FakeAudioSessionController,
        graph: FakeAudioGraph,
        center: NotificationCenter
    ) {
        let center = NotificationCenter()
        let controller = FakeAudioSessionController()
        let session = AudioSession(controller: controller, notificationCenter: center)
        let graph = FakeAudioGraph()
        let engine = AudioEngine(session: session, graph: graph)
        return (engine, session, controller, graph, center)
    }

    /// Lets the main-actor task created by a notification observer run.
    private func settle() async throws {
        for _ in 0..<10 {
            await Task.yield()
        }
        try await Task.sleep(for: .milliseconds(30))
    }

    // MARK: - Shared session

    @Test func sessionConfiguresAmbientMixAndActivates() {
        let controller = FakeAudioSessionController()
        let session = AudioSession(
            controller: controller,
            notificationCenter: NotificationCenter()
        )

        #expect(session.start())
        #expect(controller.configureCount == 1)
        #expect(controller.activationRequests == [true])
        #expect(controller.isActive)
        #expect(session.isActive)
        #expect(session.canPlay)
        #expect(session.start())
        #expect(controller.configureCount == 1, "the category is configured once")

        session.setMuted(true)
        #expect(!session.canPlay)

        session.stop()
        #expect(controller.activationRequests.last == false)
        #expect(!session.isActive)
        #expect(!session.canPlay)
    }

    @Test func failedActivationLeavesTheSessionInactive() {
        let controller = FakeAudioSessionController()
        controller.activationError = AudioTestError.startFailed
        let session = AudioSession(
            controller: controller,
            notificationCenter: NotificationCenter()
        )

        #expect(!session.start())
        #expect(!session.isActive)
    }

    @Test func backgroundStopsTheSessionAndForegroundDoesNotActivateItByItself() async throws {
        let controller = FakeAudioSessionController()
        let center = NotificationCenter()
        let session = AudioSession(controller: controller, notificationCenter: center)
        #expect(session.start())

        center.post(name: UIApplication.didEnterBackgroundNotification, object: nil)
        try await settle()
        #expect(session.isInBackground)
        #expect(!session.isActive)

        center.post(name: UIApplication.willEnterForegroundNotification, object: nil)
        try await settle()
        #expect(!session.isInBackground)
        #expect(!session.isActive, "the engine decides when to reactivate")
    }

    // MARK: - Mute

    @Test func muteSilencesTheEngineAndBlocksSfx() {
        let fixture = makeEngine()
        let engine = fixture.engine
        let graph = fixture.graph
        let session = fixture.session

        #expect(engine.start())
        engine.switchTrack(.home)
        #expect(graph.masterVolume == 1)
        #expect(graph.musicPlayCount == 1)

        engine.setMuted(true)
        #expect(engine.isMuted)
        #expect(session.isMuted)
        #expect(graph.masterVolume == 0, "the mute master silences every node")
        #expect(graph.stopMusicCount == 1)

        let batchesBefore = graph.sfxBatches.count
        #expect(!engine.playSfx(.tap))
        #expect(graph.sfxBatches.count == batchesBefore)

        #expect(!engine.start())

        engine.setMuted(false)
        #expect(!engine.isMuted)
        #expect(!session.isMuted)
        #expect(graph.masterVolume == 1)
        #expect(graph.musicPlayCount == 2, "unmuting resumes the current loop")
        #expect(engine.playSfx(.tap))
        #expect(graph.sfxBatches.count == batchesBefore + 1)
    }

    @Test func engineConstructedWhileSessionMutedStaysSilent() {
        let center = NotificationCenter()
        let controller = FakeAudioSessionController()
        let session = AudioSession(controller: controller, notificationCenter: center)
        session.setMuted(true)

        let graph = FakeAudioGraph()
        let engine = AudioEngine(session: session, graph: graph)

        #expect(engine.isMuted, "the engine adopts the session's mute at construction")
        #expect(graph.masterVolume == 0)

        #expect(!engine.start())
        engine.switchTrack(.home)
        #expect(!engine.playSfx(.tap))

        #expect(graph.startCount == 0)
        #expect(graph.musicPlayCount == 0)
        #expect(graph.sfxBatches.isEmpty)

        session.setMuted(false)
        #expect(!engine.isMuted)
        #expect(graph.startCount == 1)
        #expect(graph.musicPlayCount == 1)
        #expect(graph.masterVolume == 1)
    }

    // MARK: - Music

    @Test func startIsIdempotent() {
        let fixture = makeEngine()
        #expect(fixture.engine.start())
        #expect(fixture.engine.start())
        #expect(fixture.graph.startCount == 1)
    }

    @Test func switchingTracksDoesNotDoubleStart() {
        let fixture = makeEngine()
        let engine = fixture.engine
        let graph = fixture.graph
        #expect(engine.start())

        engine.switchTrack(.home)
        engine.switchTrack(.home)
        #expect(graph.musicPlayCount == 1)
        #expect(engine.currentTrack == .home)

        engine.switchTrack(.game)
        engine.switchTrack(.game)
        #expect(graph.musicPlayCount == 2)
        #expect(engine.currentTrack == .game)
        #expect(graph.musicLoops.last == AudioScore.loop(for: .game))

        engine.switchTrack(.home)
        #expect(graph.musicPlayCount == 3)
        #expect(graph.musicLoops.last == AudioScore.loop(for: .home))
    }

    @Test func musicLoopsFollowThePentatonicReference() {
        let home = AudioScore.loop(for: .home)
        #expect(home.tones.count == AudioScore.homePattern.count)
        #expect(abs(home.duration - Double(AudioScore.homePattern.count) * AudioScore.homeBeat) < 0.0001)
        #expect(home.tones.allSatisfy { $0.waveform == .sine })

        let game = AudioScore.loop(for: .game)
        let bass = game.tones.filter { $0.waveform == .triangle }
        #expect(game.tones.count == AudioScore.gamePattern.count + 3)
        #expect(bass.count == 3, "every fourth step gets a low triangle bass")
        #expect(AudioScore.musicGain == 0.07)
        #expect(AudioScore.sfxGain == 0.18)

        let allFrequencies = Set(AudioScore.frequencies)
        for tone in home.tones + game.tones {
            #expect(tone.duration > 0)
            #expect(tone.start >= 0)
            #expect(tone.amplitude > 0)
            #expect(allFrequencies.contains(tone.frequency) || allFrequencies.contains(tone.frequency * 2))
        }
        #expect(home.tones.allSatisfy { allFrequencies.contains($0.frequency) })
        #expect(game.tones.filter { $0.waveform == .sine }.allSatisfy { allFrequencies.contains($0.frequency) })
    }

    // MARK: - SFX

    @Test func everySfxNameMapsToValidTones() {
        #expect(SfxName.allCases.count == 5)
        for name in SfxName.allCases {
            let tones = AudioScore.sfx(name)
            #expect(!tones.isEmpty, "\(name) needs at least one tone")
            for tone in tones {
                #expect(tone.start >= 0)
                #expect(tone.duration > 0)
                #expect(tone.frequency > 0)
                #expect(tone.amplitude > 0 && tone.amplitude <= 1)
            }
        }
    }

    @Test func playingEverySfxReachesTheGraph() {
        let fixture = makeEngine()
        let engine = fixture.engine
        let graph = fixture.graph
        #expect(engine.start())

        for name in SfxName.allCases {
            #expect(engine.playSfx(name))
        }
        #expect(graph.sfxBatches.count == SfxName.allCases.count)
        #expect(graph.sfxBatches.first == AudioScore.sfx(.correct))
        #expect(graph.sfxBatches.last == AudioScore.sfx(.tap))
    }

    // MARK: - Lifecycle

    @Test func backgroundStopsTheEngineAndForegroundResumesWhenNotMuted() async throws {
        let fixture = makeEngine()
        let engine = fixture.engine
        let graph = fixture.graph
        let center = fixture.center

        #expect(engine.start())
        engine.switchTrack(.game)

        center.post(name: UIApplication.didEnterBackgroundNotification, object: nil)
        try await settle()
        #expect(!engine.isRunning)
        #expect(!graph.isRunning)
        #expect(graph.stopCount >= 1)

        let playsBefore = graph.musicPlayCount
        center.post(name: UIApplication.willEnterForegroundNotification, object: nil)
        try await settle()
        #expect(engine.isRunning)
        #expect(graph.isRunning)
        #expect(graph.musicPlayCount == playsBefore + 1)
    }

    @Test func foregroundDoesNotStartWhileMuted() async throws {
        let fixture = makeEngine()
        let engine = fixture.engine
        let graph = fixture.graph
        let center = fixture.center

        #expect(engine.start())
        engine.switchTrack(.home)
        engine.setMuted(true)

        center.post(name: UIApplication.didEnterBackgroundNotification, object: nil)
        try await settle()
        center.post(name: UIApplication.willEnterForegroundNotification, object: nil)
        try await settle()

        #expect(!engine.isRunning)
        #expect(!graph.isRunning)

        engine.setMuted(false)
        #expect(engine.isRunning)
        #expect(graph.isRunning)
    }

    @Test func interruptionStopsTheEngineAndResumesOnlyWhenAllowed() async throws {
        let fixture = makeEngine()
        let engine = fixture.engine
        let graph = fixture.graph
        let center = fixture.center

        #expect(engine.start())
        engine.switchTrack(.home)

        center.post(
            name: AVAudioSession.interruptionNotification,
            object: nil,
            userInfo: [AVAudioSessionInterruptionTypeKey: AVAudioSession.InterruptionType.began.rawValue]
        )
        try await settle()
        #expect(!engine.isRunning)
        #expect(!graph.isRunning)

        let playsBefore = graph.musicPlayCount
        center.post(
            name: AVAudioSession.interruptionNotification,
            object: nil,
            userInfo: [
                AVAudioSessionInterruptionTypeKey: AVAudioSession.InterruptionType.ended.rawValue,
                AVAudioSessionInterruptionOptionKey: AVAudioSession.InterruptionOptions.shouldResume.rawValue
            ]
        )
        try await settle()
        #expect(engine.isRunning)
        #expect(graph.musicPlayCount == playsBefore + 1)

        center.post(
            name: AVAudioSession.interruptionNotification,
            object: nil,
            userInfo: [AVAudioSessionInterruptionTypeKey: AVAudioSession.InterruptionType.began.rawValue]
        )
        try await settle()
        center.post(
            name: AVAudioSession.interruptionNotification,
            object: nil,
            userInfo: [AVAudioSessionInterruptionTypeKey: AVAudioSession.InterruptionType.ended.rawValue]
        )
        try await settle()
        #expect(!engine.isRunning, "an interruption without shouldResume stays stopped")
    }

    @Test func routeChangeDoesNotLeaveTheEngineBroken() async throws {
        let fixture = makeEngine()
        let engine = fixture.engine
        let graph = fixture.graph
        let center = fixture.center

        #expect(engine.start())
        engine.switchTrack(.home)

        center.post(name: AVAudioSession.routeChangeNotification, object: nil)
        try await settle()
        #expect(engine.isRunning)
        #expect(graph.isRunning)
    }

    @Test func realGraphConstructsWithoutStarting() {
        let graph = AVAudioEngineGraph()
        #expect(!graph.isRunning)
        graph.masterVolume = 0.5
        #expect(abs(graph.masterVolume - 0.5) < 0.0001)
    }

    // MARK: - Voice player integration

    private func makeVoiceFixture() throws -> (manifest: VoiceManifest, root: URL) {
        let root = FileManager.default.temporaryDirectory
            .appendingPathComponent("lumi-audio-tests-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)

        let relative = "Voice/en/clip.m4a"
        let file = root.appendingPathComponent(relative)
        try FileManager.default.createDirectory(
            at: file.deletingLastPathComponent(),
            withIntermediateDirectories: true
        )
        try Data(repeating: 0, count: 64).write(to: file)

        let data = try JSONSerialization.data(withJSONObject: [
            "schemaVersion": 1,
            "entries": [[
                "key": "greeting",
                "locale": "en",
                "text": "Hello",
                "file": relative
            ]]
        ])
        return (try VoiceManifest(data: data), root)
    }

    @Test func voicePlayerFollowsTheSharedSession() async throws {
        let center = NotificationCenter()
        let controller = FakeAudioSessionController()
        let session = AudioSession(controller: controller, notificationCenter: center)
        let fixture = try makeVoiceFixture()

        var made: [FakeSessionVoicePlayer] = []
        let player = VoicePlayer(
            manifest: fixture.manifest,
            resourceRoot: fixture.root,
            notificationCenter: NotificationCenter(),
            playerFactory: { url in
                let fake = FakeSessionVoicePlayer(url: url)
                made.append(fake)
                return fake
            },
            audioSession: session
        )

        #expect(player.play(key: "greeting", locale: "en"))
        #expect(player.isPlaying)
        #expect(controller.activationRequests.contains(true), "the shared session activates before voice")

        session.setMuted(true)
        #expect(player.isMuted)
        #expect(!player.isPlaying)
        #expect(made[0].stopCount == 1)
        #expect(!player.play(key: "greeting", locale: "en"))

        session.setMuted(false)
        #expect(!player.isMuted)
        #expect(player.play(key: "greeting", locale: "en"))

        player.isMuted = true
        #expect(session.isMuted, "muting voice mutes the shared master")
        player.isMuted = false
        #expect(!session.isMuted)
        #expect(player.play(key: "greeting", locale: "en"))

        center.post(
            name: AVAudioSession.interruptionNotification,
            object: nil,
            userInfo: [AVAudioSessionInterruptionTypeKey: AVAudioSession.InterruptionType.began.rawValue]
        )
        try await settle()
        #expect(!player.isPlaying)

        center.post(
            name: AVAudioSession.interruptionNotification,
            object: nil,
            userInfo: [
                AVAudioSessionInterruptionTypeKey: AVAudioSession.InterruptionType.ended.rawValue,
                AVAudioSessionInterruptionOptionKey: AVAudioSession.InterruptionOptions.shouldResume.rawValue
            ]
        )
        try await settle()
        #expect(player.play(key: "greeting", locale: "en"))

        center.post(name: UIApplication.didEnterBackgroundNotification, object: nil)
        try await settle()
        #expect(!player.isPlaying)
        #expect(!player.play(key: "greeting", locale: "en"))
    }
}
