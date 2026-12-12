import Foundation

/// The home and game pentatonic loops.
///
/// The player only decides which loop is current; `AudioEngine` owns mute and
/// session policy. Asking for the playing track again is a no-op, which is what
/// keeps home/game navigation from starting a second copy of the loop.
@MainActor
final class MusicPlayer {
    private let graph: any AudioRendering

    private(set) var currentTrack: MusicTrack?
    private(set) var isPlaying = false

    init(graph: any AudioRendering) {
        self.graph = graph
    }

    /// Switches to `track`, or resumes it after a pause.
    func switchTrack(_ track: MusicTrack) {
        if currentTrack == track, isPlaying {
            return
        }
        currentTrack = track
        graph.playMusic(AudioScore.loop(for: track))
        isPlaying = true
    }

    func stop() {
        guard isPlaying else { return }
        graph.stopMusic()
        isPlaying = false
    }

    /// Marks the loop paused after the graph was stopped by the engine.
    func suspend() {
        isPlaying = false
    }
}
