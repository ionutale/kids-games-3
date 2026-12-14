import Observation

/// The three audio/visual reactions the shell reports after an answer.
enum GameFeedback: Equatable {
    case correct
    case wrong
    case win
}

/// The testable seam between a game engine and the shared shell.
///
/// It owns exactly one `GameSession` for one level, forwards the session's
/// read-only state to the views, and turns taps into session calls plus
/// feedback/voice callbacks. The view never decides correctness and never
/// advances a round: it shows feedback for 0.9 seconds and then calls
/// `advance()`.
///
/// The callbacks are injected so unit tests can record SFX and voice keys
/// without starting audio hardware.
@MainActor
@Observable
final class GameShellModel {
    let game: GameContent
    private(set) var level: Int
    private(set) var session: GameSession
    private(set) var feedback: GameFeedback?
    /// Increments for every wrong answer; the choice view uses it to replay the
    /// shake even when two wrong taps leave the phase at `.wrong`.
    private(set) var wrongAttempts = 0

    @ObservationIgnored private let onFeedback: (GameFeedback) -> Void
    @ObservationIgnored private let onVoice: (String) -> Void
    @ObservationIgnored private let onLevelComplete: ((Int) -> Void)?

    init(
        game: GameContent,
        level: LevelContent,
        progress: Progress,
        onFeedback: @escaping (GameFeedback) -> Void = { _ in },
        onVoice: @escaping (String) -> Void = { _ in },
        onLevelComplete: ((Int) -> Void)? = nil
    ) {
        self.game = game
        self.level = level.level
        self.session = GameSession(game: game, level: level, progress: progress)
        self.onFeedback = onFeedback
        self.onVoice = onVoice
        self.onLevelComplete = onLevelComplete
        wireCompletion()
    }

    // MARK: - Forwarded session state

    var phase: GameSession.Phase { session.phase }
    var pips: [Bool] { session.pips }
    var roundIndex: Int { session.roundIndex }
    var hintStage: Int { session.hintStage }
    var hintText: String? { session.hintText }
    var hintAnswer: String? { session.hintAnswer }
    var nextLevel: Int? { session.nextLevel }
    var currentRound: RoundContent? { session.currentRound }

    /// The current round's choice payload, or nil for the sequence and the
    /// remaining engines Task 22 owns.
    var choicePayload: ChoicePayload? {
        guard case .choice(let payload)? = currentRound?.payload else { return nil }
        return payload
    }

    /// The current round's sequence payload, or nil for every other engine.
    var sequencePayload: SequencePayload? {
        guard case .sequence(let payload)? = currentRound?.payload else { return nil }
        return payload
    }

    /// The item the stage-two hint should highlight.
    ///
    /// The live progress belongs to `SequenceGameView`'s `SequenceSession`; this
    /// shell-level value names the round's first expected item so the hint can
    /// also be announced before the first placement.
    var sequenceNextExpectedItemID: String? {
        guard hintStage >= HintRules.maximumStage, let payload = sequencePayload else {
            return nil
        }
        return payload.correctOrder.first
    }

    /// The fill board's first `?` slot at stage two, else nil.
    var sequenceNextExpectedSlotID: String? {
        guard hintStage >= HintRules.maximumStage,
              sequencePayload?.mode == .fill,
              let round = currentRound
        else { return nil }
        return round.scene.items.first { $0.label == "?" }?.id
    }

    /// The correct option's spoken label at hint stage two, else nil.
    ///
    /// This is presentation only: the session already gates `hintAnswer` to
    /// stage two, and the option carries its own localized accessibility label.
    var hintAnswerLabel: String? {
        guard hintStage >= HintRules.maximumStage,
              let answer = hintAnswer,
              let option = choicePayload?.options.first(where: { $0.id == answer })
        else { return nil }
        return OptionArtContent(option: option).accessibilityLabel
    }

    // MARK: - Playing

    /// Answers with a tapped option id. Only `.playing` and `.wrong` accept a
    /// tap; feedback is set from the session's resulting phase.
    func select(optionID: String) {
        guard phase == .playing || phase == .wrong else { return }

        session.answer(optionID)

        switch session.phase {
        case .correct:
            feedback = .correct
            onFeedback(.correct)
            onVoice("correctTap")
        case .wrong:
            wrongAttempts += 1
            feedback = .wrong
            onFeedback(.wrong)
            onVoice("tryAgain")
        case .playing, .levelComplete:
            break
        }
    }

    /// Answers a sequence step. `isCorrect` is the sequence engine's verdict:
    /// a wrong step is `.wrong`, and only the step that solves the round is
    /// correct. Feedback and voice match the choice engine.
    func answerSequence(isCorrect: Bool) {
        guard phase == .playing || phase == .wrong else { return }

        session.answer(isCorrect: isCorrect)

        switch session.phase {
        case .correct:
            feedback = .correct
            onFeedback(.correct)
            onVoice("correctTap")
        case .wrong:
            wrongAttempts += 1
            feedback = .wrong
            onFeedback(.wrong)
            onVoice("tryAgain")
        case .playing, .levelComplete:
            break
        }
    }

    /// A correct partial sequence step. It hides the previous wrong feedback
    /// while the round continues; the step itself does not answer the round.
    func acknowledgeSequencePlacement() {
        guard phase == .wrong else { return }
        feedback = nil
    }

    /// Moves past correct feedback. The view schedules the 0.9 s delay; the
    /// shell itself never advances on a timer.
    func advance() {
        guard feedback == .correct, session.phase == .correct else { return }

        feedback = nil
        session.next()

        if session.phase == .playing {
            announcePrompt()
        }
        // `.levelComplete` is announced by the session callback, which has
        // already set `.win`.
    }

    /// Counts one help tap, raising the written/answer hint stage.
    func requestHint() {
        session.requestHint()
    }

    /// Marks the round as idle after the view's 20-second timer.
    func markIdle() {
        session.markIdle()
    }

    /// Restarts this level from round one and re-arms completion.
    func replay() {
        session.replay()
        feedback = nil
        wrongAttempts = 0
        announcePrompt()
    }

    /// Plays the current round's prompt voice.
    func replayPrompt() {
        announcePrompt()
    }

    /// Sends the current round's `voiceKey` through the voice callback.
    func announcePrompt() {
        guard let key = currentRound?.voiceKey, !key.isEmpty else { return }
        onVoice(key)
    }

    // MARK: - Private

    private func wireCompletion() {
        session.onLevelComplete = { [weak self] completedLevel in
            self?.handleLevelComplete(completedLevel)
        }
    }

    /// One win per completed level. The session guards repeated `next()` calls
    /// and `replay()` re-arms it for a legitimate second completion.
    private func handleLevelComplete(_ completedLevel: Int) {
        feedback = .win
        onFeedback(.win)
        onVoice("levelComplete")
        onLevelComplete?(completedLevel)
    }
}
