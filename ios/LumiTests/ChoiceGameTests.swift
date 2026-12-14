import Foundation
import Testing
@testable import Lumi

/// The shared shell's choice engine, driven by the real generated `letters`
/// pack: prompt voice, correct/wrong feedback, hints, completion, replay and the
/// next-level hand-off.
///
/// The shell takes recording closures instead of audio, so these tests assert
/// exactly which sound and voice keys were requested and in what order.
@MainActor
@Suite struct ChoiceGameTests {
    private final class Recorder {
        var feedback: [GameFeedback] = []
        var voices: [String] = []
        var completedLevels: [Int] = []
    }

    private func makeShell(
        level levelNumber: Int = 1,
        gameID: String = "letters"
    ) throws -> (shell: GameShellModel, recorder: Recorder, game: GameContent, level: LevelContent) {
        let pack = try GeneratedPack.pack("en")
        let game = try #require(pack.games.first { $0.id == gameID }, "missing game \(gameID)")
        let level = try #require(
            game.levels.first { $0.level == levelNumber },
            "missing level \(levelNumber) in \(gameID)"
        )
        let recorder = Recorder()
        let shell = GameShellModel(
            game: game,
            level: level,
            progress: Lumi.Progress(),
            onFeedback: { recorder.feedback.append($0) },
            onVoice: { recorder.voices.append($0) },
            onLevelComplete: { recorder.completedLevels.append($0) }
        )
        return (shell, recorder, game, level)
    }

    private func payload(_ shell: GameShellModel) throws -> ChoicePayload {
        try #require(shell.choicePayload, "the letters rounds are choice payloads")
    }

    private func answerCorrectly(_ shell: GameShellModel) throws {
        shell.select(optionID: try payload(shell).correctOptionID)
    }

    private func hintAnswerLabel(_ shell: GameShellModel) throws -> String {
        let payload = try payload(shell)
        let option = try #require(payload.options.first { $0.id == payload.correctOptionID })
        return OptionArtContent(option: option).accessibilityLabel
    }

    // MARK: - Prompt voice

    @Test func announcingAndReplayingSpeakTheRoundsOwnPrompt() throws {
        let (shell, recorder, _, _) = try makeShell()
        let round = try #require(shell.currentRound)

        shell.announcePrompt()
        #expect(recorder.voices == [round.voiceKey])

        shell.replayPrompt()
        #expect(recorder.voices == [round.voiceKey, round.voiceKey])
    }

    // MARK: - Correct

    @Test func aCorrectAnswerSetsFeedbackAndWaitsForAdvance() throws {
        let (shell, recorder, _, _) = try makeShell()
        let firstPrompt = try #require(shell.currentRound).voiceKey

        try answerCorrectly(shell)

        #expect(shell.phase == .correct)
        #expect(shell.feedback == .correct)
        #expect(recorder.feedback == [.correct])
        #expect(recorder.voices == ["correctTap"])
        #expect(shell.roundIndex == 0, "the shell never auto-advances")
        #expect(shell.currentRound?.voiceKey == firstPrompt)
        #expect(shell.pips == [true, false, false])

        shell.advance()

        #expect(shell.phase == .playing)
        #expect(shell.roundIndex == 1)
        #expect(shell.feedback == nil)
        #expect(recorder.voices.last == shell.currentRound?.voiceKey)
        #expect(recorder.voices.last != firstPrompt)
    }

    @Test func aSecondAnswerIsIgnoredWhileShowingCorrectFeedback() throws {
        let (shell, recorder, _, _) = try makeShell()
        let payload = try payload(shell)
        let other = try #require(payload.options.first { $0.id != payload.correctOptionID })

        try answerCorrectly(shell)
        shell.select(optionID: other.id)

        #expect(recorder.feedback == [.correct])
        #expect(recorder.voices == ["correctTap"])
        #expect(shell.phase == .correct)
    }

    // MARK: - Wrong

    @Test func aWrongAnswerSetsFeedbackAndKeepsTheRound() throws {
        let (shell, recorder, _, _) = try makeShell()
        let firstRound = try #require(shell.currentRound)
        let wrong = try #require(
            try payload(shell).options.first { $0.id != shell.choicePayload?.correctOptionID }
        )

        shell.select(optionID: wrong.id)

        #expect(shell.phase == .wrong)
        #expect(shell.feedback == .wrong)
        #expect(recorder.feedback == [.wrong])
        #expect(recorder.voices == ["tryAgain"])
        #expect(shell.roundIndex == 0)
        #expect(shell.currentRound?.id == firstRound.id)
        #expect(shell.pips == [false, false, false])

        // A second tap can recover the same round.
        try answerCorrectly(shell)
        #expect(shell.phase == .correct)
        #expect(shell.feedback == .correct)
        #expect(shell.pips == [true, false, false])
    }

    // MARK: - Hints

    @Test func twoMissesShowTheWrittenHintWithoutTheAnswer() throws {
        let (shell, _, _, _) = try makeShell()

        shell.select(optionID: "__definitely-not-an-option__")
        #expect(shell.hintStage == 0)
        #expect(shell.hintText == nil)

        shell.select(optionID: "__definitely-not-an-option__")
        #expect(shell.hintStage == 1)
        #expect(shell.hintText == shell.currentRound?.hint?.text)
        #expect(shell.hintAnswerLabel == nil)
        #expect(shell.hintAnswer == nil)
    }

    @Test func fourMissesRevealTheAnswerLabel() throws {
        let (shell, _, _, _) = try makeShell()

        for _ in 0..<4 {
            shell.select(optionID: "__definitely-not-an-option__")
        }

        #expect(shell.hintStage == 2)
        let answer = try payload(shell).correctOptionID
        #expect(shell.hintAnswer == answer)
        let expectedLabel = try hintAnswerLabel(shell)
        #expect(shell.hintAnswerLabel == expectedLabel)
    }

    @Test func twoHelpTapsRevealTheAnswerLabel() throws {
        let (shell, _, _, _) = try makeShell()

        shell.requestHint()
        #expect(shell.hintStage == 1)
        #expect(shell.hintAnswerLabel == nil)

        shell.requestHint()
        #expect(shell.hintStage == 2)
        let label = try #require(shell.hintAnswerLabel)
        #expect(!label.isEmpty)
        let expectedLabel = try hintAnswerLabel(shell)
        #expect(label == expectedLabel)
    }

    @Test func aCorrectRoundClearsTheHintForTheNextRound() throws {
        let (shell, _, _, _) = try makeShell()

        for _ in 0..<4 {
            shell.select(optionID: "__definitely-not-an-option__")
        }
        #expect(shell.hintStage == 2)

        try answerCorrectly(shell)
        shell.advance()

        #expect(shell.roundIndex == 1)
        #expect(shell.hintStage == 0)
        #expect(shell.hintText == nil)
        #expect(shell.hintAnswerLabel == nil)
    }

    // MARK: - Completion

    @Test func completingEveryRoundWinsExactlyOnce() throws {
        let (shell, recorder, _, _) = try makeShell()

        for _ in 0..<3 {
            try answerCorrectly(shell)
            shell.advance()
        }

        #expect(shell.phase == .levelComplete)
        #expect(shell.feedback == .win)
        #expect(shell.pips == [true, true, true])
        #expect(recorder.completedLevels == [1])
        #expect(recorder.feedback.filter { $0 == .win }.count == 1)
        #expect(recorder.voices.filter { $0 == "levelComplete" }.count == 1)

        // Completion is inert: a repeated advance or answer cannot fire again.
        shell.advance()
        shell.select(optionID: "__anything__")
        #expect(recorder.completedLevels == [1])
        #expect(recorder.feedback.filter { $0 == .win }.count == 1)
    }

    // MARK: - Replay

    @Test func replayResetsTheRoundPipsAndFeedback() throws {
        let (shell, recorder, _, _) = try makeShell()
        let firstPrompt = try #require(shell.currentRound).voiceKey

        try answerCorrectly(shell)
        shell.advance()
        #expect(shell.roundIndex == 1)
        #expect(shell.pips == [true, false, false])

        shell.replay()

        #expect(shell.phase == .playing)
        #expect(shell.roundIndex == 0)
        #expect(shell.pips == [false, false, false])
        #expect(shell.feedback == nil)
        #expect(shell.hintStage == 0)
        #expect(recorder.voices.last == firstPrompt)
    }

    @Test func replayAfterCompletionCanCompleteTheLevelAgain() throws {
        let (shell, recorder, _, _) = try makeShell()

        for _ in 0..<3 {
            try answerCorrectly(shell)
            shell.advance()
        }
        #expect(shell.phase == .levelComplete)
        #expect(recorder.completedLevels == [1])

        shell.replay()
        #expect(shell.phase == .playing)
        #expect(shell.feedback == nil)

        for _ in 0..<3 {
            try answerCorrectly(shell)
            shell.advance()
        }

        #expect(shell.phase == .levelComplete)
        #expect(recorder.completedLevels == [1, 1], "replay re-arms the callback")
    }

    // MARK: - Next level

    @Test func startNextLevelOpensALevelTwoSession() throws {
        let (shell, recorder, game, _) = try makeShell()

        for _ in 0..<3 {
            try answerCorrectly(shell)
            shell.advance()
        }
        #expect(shell.nextLevel == 2)

        #expect(shell.startNextLevel())

        #expect(shell.level == 2)
        #expect(shell.phase == .playing)
        #expect(shell.roundIndex == 0)
        #expect(shell.pips == [false, false, false])
        #expect(shell.feedback == nil)
        #expect(recorder.voices.last == shell.currentRound?.voiceKey)

        let levelTwo = try #require(game.levels.first { $0.level == 2 })
        #expect(shell.currentRound?.id == levelTwo.rounds.first?.id)
    }

    @Test func startNextLevelReturnsFalseAtLevelTen() throws {
        let (shell, _, _, _) = try makeShell(level: 10)

        #expect(shell.nextLevel == nil)
        #expect(!shell.startNextLevel())
        #expect(shell.level == 10)
    }

    // MARK: - Non-choice dispatch

    @Test func aNonChoiceRoundHasNoChoicePayloadForTheWaitingState() throws {
        let (shell, _, _, _) = try makeShell(level: 1, gameID: "memory")

        #expect(shell.currentRound?.payload.kind == .memory)
        #expect(shell.choicePayload == nil, "the shell shows game.unavailable, never a guessed engine")
    }

    // MARK: - Audio key mapping

    @Test func feedbackVoiceKeysUseTheManifestNamespace() {
        #expect(GameScreen.manifestVoiceKey("correctTap") == "ui.correctTap")
        #expect(GameScreen.manifestVoiceKey("tryAgain") == "ui.tryAgain")
        #expect(GameScreen.manifestVoiceKey("levelComplete") == "ui.levelComplete")
        #expect(
            GameScreen.manifestVoiceKey("letters-1-1-prompt") == "letters-1-1-prompt",
            "round prompts already carry their manifest key"
        )
    }

    // MARK: - Idle hint
    @Test func markingIdleShowsTheHintThroughTheSessionGuard() throws {
        let (shell, _, _, _) = try makeShell()

        shell.markIdle()
        #expect(shell.hintStage == 1)

        let (correctShell, _, _, _) = try makeShell()
        try answerCorrectly(correctShell)
        correctShell.markIdle()
        #expect(correctShell.hintStage == 0, "the session ignores idle while showing correct feedback")
    }
}
