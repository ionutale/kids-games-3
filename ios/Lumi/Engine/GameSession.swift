import Observation

/// The shared round state machine for every game engine.
///
/// One session plays exactly one level. It owns the round cursor, the pips,
/// the miss/manual-help counters and the idle hint. `answer` only decides
/// whether the round is correct or wrong; `next` moves on, so the UI can show
/// feedback (and play a sound) before advancing. A correct answer never
/// advances by itself and a wrong answer never advances at all.
@MainActor
@Observable
final class GameSession {
    enum Phase: Equatable {
        case playing
        case correct
        case wrong
        case levelComplete
    }

    let game: GameContent
    let level: LevelContent

    private let rounds: [RoundContent]

    private(set) var progress: Progress
    private(set) var roundIndex: Int = 0
    private(set) var phase: Phase = .playing
    private(set) var pips: [Bool]
    private(set) var misses: Int = 0
    private(set) var manualHints: Int = 0
    private(set) var idleHint: Bool = false

    /// Called once when the last round has been answered and `next()` completes
    /// the level. `replay()` re-arms it for a second completion.
    @ObservationIgnored var onLevelComplete: ((Int) -> Void)?

    private var didCompleteLevel = false

    init(game: GameContent, level: LevelContent, progress: Progress) {
        self.game = game
        self.level = level
        self.progress = progress
        self.rounds = level.rounds
        self.pips = Array(repeating: false, count: level.rounds.count)
    }

    // MARK: - State

    var currentRound: RoundContent? {
        rounds.indices.contains(roundIndex) ? rounds[roundIndex] : nil
    }

    var roundCount: Int {
        rounds.count
    }

    /// The next level in this game, or `nil` at level ten.
    var nextLevel: Int? {
        let candidate = level.level + 1
        return game.levels.contains { $0.level == candidate } ? candidate : nil
    }

    var hintStage: Int {
        HintRules.stage(misses: misses, manualHints: manualHints, idle: idleHint)
    }

    /// The round's written hint, exposed from stage one onwards.
    var hintText: String? {
        guard hintStage >= 1 else { return nil }
        return currentRound?.hint?.text
    }

    /// The canonical solved token, exposed only at stage two. The UI uses this
    /// to highlight the answer; the session itself never renders text.
    var hintAnswer: String? {
        guard hintStage >= HintRules.maximumStage else { return nil }
        return currentRound?.correctAnswerToken
    }

    // MARK: - Playing

    /// Answers the current round with a solved token. Choice games pass the
    /// tapped option id; the other engines pass the token their engine builds
    /// when the round is solved. An answer during `.wrong` is allowed so a
    /// child can simply tap again.
    func answer(_ token: String) {
        guard canAnswer, let round = currentRound else { return }
        answer(isCorrect: token == round.correctAnswerToken)
    }

    /// Engine seam for multi-step rounds that decide their own correctness
    /// (sort, memory, jigsaw, spell, sequence). The rules are identical:
    /// correct marks the pip, wrong increments the miss counter, nothing
    /// advances.
    func answer(isCorrect: Bool) {
        guard canAnswer, rounds.indices.contains(roundIndex) else { return }

        if isCorrect {
            pips[roundIndex] = true
            phase = .correct
        } else {
            misses += 1
            phase = .wrong
        }
    }

    /// Advances after a correct answer. On the last round this completes the
    /// level, records the clear and fires `onLevelComplete` exactly once.
    func next() {
        guard phase == .correct else { return }

        guard roundIndex + 1 < rounds.count else {
            phase = .levelComplete
            completeLevelIfNeeded()
            return
        }

        roundIndex += 1
        resetRoundHints()
        phase = .playing
    }

    /// Restarts the level from round one with fresh pips and hints.
    func replay() {
        guard !rounds.isEmpty else { return }
        roundIndex = 0
        pips = Array(repeating: false, count: rounds.count)
        resetRoundHints()
        didCompleteLevel = false
        phase = .playing
    }

    /// Counts one manual "help" tap, which raises the hint stage.
    func requestHint() {
        guard canAnswer else { return }
        manualHints += 1
    }

    /// Counts one recoverable miss without changing the phase.
    ///
    /// The memory engine uses this for a mismatch: the board must stay playable
    /// while the two cards are visible, and the hint ladder should still react
    /// to repeated misses. Every other engine reports a wrong answer through
    /// `answer(isCorrect:)`, which also enters `.wrong`.
    func recordMiss() {
        guard canAnswer else { return }
        misses += 1
    }

    /// Marks the child as idle; the UI's timer calls this after the web's
    /// 20-second delay.
    func markIdle() {
        guard canAnswer else { return }
        idleHint = true
    }

    // MARK: - Private

    private var canAnswer: Bool {
        phase == .playing || phase == .wrong
    }

    private func resetRoundHints() {
        misses = 0
        manualHints = 0
        idleHint = false
    }

    private func completeLevelIfNeeded() {
        guard !didCompleteLevel else { return }
        didCompleteLevel = true
        progress.markCleared(gameID: game.id, level: level.level)
        onLevelComplete?(level.level)
    }
}

extension RoundContent {
    /// The single string an engine reports when the round is solved.
    ///
    /// Choice and spell answers are self-evident. The multi-step payloads use a
    /// deterministic, stable encoding of their solved state so the session can
    /// compare without knowing how each engine works.
    var correctAnswerToken: String {
        switch payload {
        case .choice(let payload):
            payload.correctOptionID
        case .sequence(let payload):
            payload.correctOrder.joined(separator: ",")
        case .sort(let payload):
            payload.correctBucket
                .sorted { $0.key < $1.key }
                .map { "\($0.key)=\($0.value)" }
                .joined(separator: ",")
        case .memory(let payload):
            Set(payload.cards.map(\.pairID)).sorted().joined(separator: ",")
        case .jigsaw(let payload):
            payload.pieces
                .sorted { $0.slotID < $1.slotID }
                .map { "\($0.slotID)=\($0.id)" }
                .joined(separator: ",")
        case .spell(let payload):
            payload.word.lowercased()
        }
    }
}
