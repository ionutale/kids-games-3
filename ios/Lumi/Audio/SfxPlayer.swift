import Foundation

/// The five gentle one-shot effects (`correct`, `wrong`, `win`, `place`, `tap`).
///
/// The score is pure data from `AudioScore`; the graph renders it into a short
/// buffer and plays it on a round-robin node pool, so quick taps do not cut each
/// other off.
@MainActor
final class SfxPlayer {
    private let graph: any AudioRendering

    init(graph: any AudioRendering) {
        self.graph = graph
    }

    func play(_ name: SfxName) {
        graph.playSfx(AudioScore.sfx(name))
    }
}
