import AVFoundation
import Foundation
import os.log

/// A music loop the app can ask for.
enum MusicTrack: String, CaseIterable, Sendable {
    case home
    case game
}

/// A one-shot effect the app can ask for.
enum SfxName: String, CaseIterable, Sendable {
    case correct
    case wrong
    case win
    case place
    case tap
}

/// One oscillator note placed inside a buffer.
struct AudioTone: Hashable, Sendable {
    enum Waveform: Hashable, Sendable {
        case sine
        case triangle
    }

    let frequency: Double
    let start: TimeInterval
    let duration: TimeInterval
    let amplitude: Double
    let waveform: Waveform

    init(
        frequency: Double,
        start: TimeInterval = 0,
        duration: TimeInterval,
        amplitude: Double,
        waveform: Waveform = .sine
    ) {
        self.frequency = frequency
        self.start = start
        self.duration = duration
        self.amplitude = amplitude
        self.waveform = waveform
    }
}

/// A seamlessly loopable sequence of tones.
struct AudioLoop: Hashable, Sendable {
    let duration: TimeInterval
    let tones: [AudioTone]
}

/// The musical language, ported from the web's `src/lib/sound.ts`.
///
/// C-major pentatonic, eight home notes and a twelve-note game loop, with the
/// same soft peaks. The bus gains are the web's 0.07 (music) and 0.18 (SFX).
enum AudioScore {
    /// C-major pentatonic: C4 D4 E4 G4 A4 C5.
    static let frequencies: [Double] = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25]

    static let homePattern = [0, 2, 4, 2, 3, 1, 4, 2]
    static let gamePattern = [0, 1, 2, 4, 3, 2, 4, 5, 4, 2, 1, 0]

    static let musicGain: Double = 0.07
    static let sfxGain: Double = 0.18

    static let homeBeat: TimeInterval = 0.55
    static let gameBeat: TimeInterval = 0.42

    static func loop(for track: MusicTrack) -> AudioLoop {
        let pattern = track == .home ? homePattern : gamePattern
        let beat = track == .home ? homeBeat : gameBeat
        var tones: [AudioTone] = []
        tones.reserveCapacity(pattern.count + pattern.count / 4)

        for (step, index) in pattern.enumerated() {
            let start = Double(step) * beat
            let soft = track == .home || step % 4 != 0
            tones.append(
                AudioTone(
                    frequency: frequencies[index],
                    start: start,
                    duration: soft ? 0.45 : 0.28,
                    amplitude: soft ? 0.045 : 0.06
                )
            )
            if track == .game, step % 4 == 0 {
                tones.append(
                    AudioTone(
                        frequency: frequencies[index] * 0.5,
                        start: start,
                        duration: 0.35,
                        amplitude: 0.03,
                        waveform: .triangle
                    )
                )
            }
        }

        return AudioLoop(duration: Double(pattern.count) * beat, tones: tones)
    }

    /// The reference SFX shapes: short, soft, and never a harsh buzz.
    static func sfx(_ name: SfxName) -> [AudioTone] {
        switch name {
        case .tap:
            return [
                AudioTone(frequency: frequencies[2], duration: 0.08, amplitude: 0.05)
            ]
        case .place:
            return [
                AudioTone(frequency: frequencies[3], duration: 0.12, amplitude: 0.09),
                AudioTone(frequency: frequencies[4], start: 0.06, duration: 0.14, amplitude: 0.07)
            ]
        case .correct:
            return [
                AudioTone(frequency: frequencies[2], duration: 0.14, amplitude: 0.11),
                AudioTone(frequency: frequencies[4], start: 0.09, duration: 0.16, amplitude: 0.10),
                AudioTone(frequency: frequencies[5], start: 0.18, duration: 0.22, amplitude: 0.09)
            ]
        case .wrong:
            // Soft low blip — Lumi never scolds.
            return [
                AudioTone(frequency: 220, duration: 0.16, amplitude: 0.07),
                AudioTone(frequency: 196, start: 0.08, duration: 0.18, amplitude: 0.05)
            ]
        case .win:
            // Little honey sparkle.
            return [
                AudioTone(frequency: frequencies[2], duration: 0.14, amplitude: 0.10),
                AudioTone(frequency: frequencies[3], start: 0.10, duration: 0.14, amplitude: 0.10),
                AudioTone(frequency: frequencies[4], start: 0.20, duration: 0.16, amplitude: 0.11),
                AudioTone(frequency: frequencies[5], start: 0.32, duration: 0.28, amplitude: 0.12),
                AudioTone(frequency: frequencies[5] * 1.5, start: 0.40, duration: 0.30, amplitude: 0.06)
            ]
        }
    }
}

/// Everything `AudioEngine` needs from an audio graph. The production graph is
/// `AVAudioEngineGraph`; tests inject a recorder so no audio hardware starts.
@MainActor
protocol AudioRendering: AnyObject {
    var isRunning: Bool { get }
    var masterVolume: Float { get set }

    func start() throws
    func stop()
    func playMusic(_ loop: AudioLoop)
    func stopMusic()
    func playSfx(_ tones: [AudioTone])
    func stopAll()
}

/// The real `AVAudioEngine` graph.
///
/// Three mixers keep the levels honest: the music bus stays at the web's 0.07,
/// the SFX bus at 0.18, and the main mixer is the mute master. Each loop and
/// effect is rendered once into a mono PCM buffer, so playback never allocates
/// on the audio thread.
@MainActor
final class AVAudioEngineGraph: AudioRendering {
    static let sampleRate: Double = 44_100

    private let engine = AVAudioEngine()
    private let format: AVAudioFormat
    private let musicMixer = AVAudioMixerNode()
    private let sfxMixer = AVAudioMixerNode()
    private let musicPlayer = AVAudioPlayerNode()
    private let sfxPlayers: [AVAudioPlayerNode]
    private var nextSfxPlayer = 0
    private var prepared = false
    private var loopBuffers: [AudioLoop: AVAudioPCMBuffer] = [:]

    init() {
        guard let format = AVAudioFormat(standardFormatWithSampleRate: Self.sampleRate, channels: 1) else {
            fatalError("44.1 kHz mono is not a valid audio format")
        }
        self.format = format
        self.sfxPlayers = (0..<4).map { _ in AVAudioPlayerNode() }

        engine.attach(musicMixer)
        engine.attach(sfxMixer)
        engine.attach(musicPlayer)

        engine.connect(musicPlayer, to: musicMixer, format: format)
        engine.connect(musicMixer, to: engine.mainMixerNode, format: format)

        for player in sfxPlayers {
            engine.attach(player)
            engine.connect(player, to: sfxMixer, format: format)
        }
        engine.connect(sfxMixer, to: engine.mainMixerNode, format: format)

        musicMixer.outputVolume = Float(AudioScore.musicGain)
        sfxMixer.outputVolume = Float(AudioScore.sfxGain)
        engine.mainMixerNode.outputVolume = 1
    }

    var isRunning: Bool {
        engine.isRunning
    }

    /// The mute master: 0 silences both buses, 1 restores them.
    var masterVolume: Float {
        get { engine.mainMixerNode.outputVolume }
        set { engine.mainMixerNode.outputVolume = max(0, min(1, newValue)) }
    }

    func start() throws {
        guard !engine.isRunning else { return }
        if !prepared {
            engine.prepare()
            prepared = true
        }
        try engine.start()
    }

    func stop() {
        stopAll()
        engine.stop()
    }

    func playMusic(_ loop: AudioLoop) {
        guard let buffer = buffer(for: loop) else { return }
        musicPlayer.stop()
        musicPlayer.scheduleBuffer(buffer, at: nil, options: [.loops], completionHandler: nil)
        musicPlayer.play()
    }

    func stopMusic() {
        musicPlayer.stop()
    }

    /// Round-robin across four players so two quick effects can overlap instead
    /// of queuing behind each other.
    func playSfx(_ tones: [AudioTone]) {
        guard !tones.isEmpty else { return }
        let player = sfxPlayers[nextSfxPlayer % sfxPlayers.count]
        nextSfxPlayer += 1

        let duration = tones.map { $0.start + $0.duration }.max() ?? 0
        guard let buffer = makeBuffer(tones: tones, duration: duration + 0.02) else { return }
        player.stop()
        player.scheduleBuffer(buffer, at: nil, options: [.interrupts], completionHandler: nil)
        player.play()
    }

    func stopAll() {
        musicPlayer.stop()
        for player in sfxPlayers {
            player.stop()
        }
    }

    // MARK: - Synthesis

    private func buffer(for loop: AudioLoop) -> AVAudioPCMBuffer? {
        if let cached = loopBuffers[loop] {
            return cached
        }
        guard let buffer = makeBuffer(tones: loop.tones, duration: loop.duration) else {
            return nil
        }
        loopBuffers[loop] = buffer
        return buffer
    }

    private func makeBuffer(tones: [AudioTone], duration: TimeInterval) -> AVAudioPCMBuffer? {
        let frames = AVAudioFrameCount((duration * format.sampleRate).rounded(.up))
        guard frames > 0, let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames) else {
            return nil
        }
        buffer.frameLength = frames
        guard let samples = buffer.floatChannelData?[0] else { return nil }

        let sampleRate = format.sampleRate

        for tone in tones where tone.frequency > 0 && tone.duration > 0 {
            let firstFrame = max(0, Int((tone.start * sampleRate).rounded()))
            let lastFrame = min(
                Int(frames),
                Int(((tone.start + tone.duration) * sampleRate).rounded())
            )
            guard firstFrame < lastFrame else { continue }

            for frame in firstFrame..<lastFrame {
                let localTime = Double(frame - firstFrame) / sampleRate
                let envelope = envelope(at: localTime, duration: tone.duration)
                let phase = 2 * Double.pi * tone.frequency * localTime
                let wave: Double
                switch tone.waveform {
                case .sine:
                    wave = sin(phase)
                case .triangle:
                    wave = (2 / Double.pi) * asin(sin(phase))
                }
                samples[frame] += Float(wave * envelope * tone.amplitude)
            }
        }

        return buffer
    }

    /// A short fade-in and a quadratic fade-out, so no note clicks.
    private func envelope(at time: TimeInterval, duration: TimeInterval) -> Double {
        let attack = min(0.04, duration * 0.2)
        if time < attack {
            return attack > 0 ? time / attack : 1
        }
        let decay = max(duration - attack, 0.0001)
        let progress = min(1, (time - attack) / decay)
        return pow(1 - progress, 2)
    }
}

/// The app-facing audio engine.
///
/// It owns the shared `AudioSession`, one `AVAudioEngineGraph`, a
/// `MusicPlayer` and an `SfxPlayer`. Mute, background/interruption handling and
/// the single-start guard live here so the two players stay simple.
@MainActor
final class AudioEngine {
    static let shared = AudioEngine()

    private static let logger = Logger(subsystem: "com.aiu-media.lumi", category: "Audio")

    private let session: AudioSession
    private let graph: any AudioRendering
    private let music: MusicPlayer
    private let sfx: SfxPlayer

    private(set) var isMuted = false
    private(set) var isRunning = false
    /// The track the app last asked for, remembered across background pauses.
    private(set) var currentTrack: MusicTrack?

    private var wantsAudio = false
    private var observerToken: UUID?

    init(
        session: AudioSession = .shared,
        graph: (any AudioRendering)? = nil
    ) {
        self.session = session
        let graph = graph ?? AVAudioEngineGraph()
        self.graph = graph
        self.music = MusicPlayer(graph: graph)
        self.sfx = SfxPlayer(graph: graph)

        // The engine can be built after the session was already muted (the
        // shared engine is lazy, so "mute, then open a game" is a real order).
        // Seed the shadow instead of assuming audio starts unmuted.
        isMuted = session.isMuted
        graph.masterVolume = isMuted ? 0 : 1

        // The closure captures self weakly: the session outlives test engines and
        // the app engine, so no token cleanup is required in deinit.
        observerToken = session.observe { [weak self] event in
            self?.handle(event)
        }
    }

    // MARK: - Lifecycle

    /// Activates the session and starts the graph. Safe to call repeatedly.
    @discardableResult
    func start() -> Bool {
        wantsAudio = true
        guard !isMuted else { return false }
        guard ensureRunning() else { return false }
        if let currentTrack {
            music.switchTrack(currentTrack)
        }
        return true
    }

    /// Stops music and effects but keeps the shared session available for voice.
    func stop() {
        wantsAudio = false
        suspendPlayback()
    }

    // MARK: - Mute

    /// The master mute. Also mutes the voice player through `AudioSession`.
    func setMuted(_ muted: Bool) {
        // Update the session first: its observer applies the same change here,
        // and an unmute then sees `session.isMuted == false` before resuming.
        session.setMuted(muted)
        applyMuted(muted)
    }

    // MARK: - Music and effects

    /// Selects the home or game loop. Calling it with the current track while it
    /// is already playing does nothing, so navigation cannot double-start it.
    func switchTrack(_ track: MusicTrack) {
        wantsAudio = true
        currentTrack = track

        guard !isMuted, ensureRunning() else {
            music.suspend()
            return
        }
        music.switchTrack(track)
    }

    /// Plays one short effect. Returns false when muted or unavailable.
    @discardableResult
    func playSfx(_ name: SfxName) -> Bool {
        guard
            !isMuted,
            !session.isMuted,
            !session.isInBackground,
            !session.isInterrupted
        else {
            return false
        }
        wantsAudio = true
        guard ensureRunning() else { return false }
        sfx.play(name)
        return true
    }

    // MARK: - Session events

    private func handle(_ event: AudioSession.Event) {
        switch event {
        case let .muteChanged(muted):
            applyMuted(muted)
        case .interruptionBegan:
            suspendPlayback()
        case let .interruptionEnded(shouldResume):
            if shouldResume {
                resumeIfPossible()
            }
        case .enteredBackground:
            suspendPlayback()
        case .enteredForeground:
            resumeIfPossible()
        case .routeChanged:
            // A route change can invalidate the graph; rebuild it if we were
            // playing. Voice stops on the same notification through the session.
            guard isRunning else { break }
            suspendPlayback()
            resumeIfPossible()
        }
    }

    private func applyMuted(_ muted: Bool) {
        guard isMuted != muted else { return }
        isMuted = muted
        graph.masterVolume = muted ? 0 : 1

        if muted {
            music.stop()
        } else {
            resumeIfPossible()
        }
    }

    private func suspendPlayback() {
        music.suspend()
        graph.stop()
        isRunning = false
    }

    private func resumeIfPossible() {
        guard wantsAudio, !isMuted else { return }
        guard ensureRunning() else {
            music.suspend()
            return
        }
        if let currentTrack {
            music.switchTrack(currentTrack)
        }
    }

    /// Activates the session and starts the graph exactly once.
    private func ensureRunning() -> Bool {
        guard
            !isMuted,
            !session.isMuted,
            !session.isInBackground,
            !session.isInterrupted
        else { return false }
        guard session.start() else { return false }

        if !graph.isRunning {
            do {
                try graph.start()
            } catch {
                Self.logger.error("audio engine could not start: \(error.localizedDescription, privacy: .public)")
                return false
            }
        }

        isRunning = true
        graph.masterVolume = isMuted ? 0 : 1
        return true
    }
}
