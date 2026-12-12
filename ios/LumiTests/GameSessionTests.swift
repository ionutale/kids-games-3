import Foundation
import Testing
@testable import Lumi

/// Exercises the real generated pack so the session sees the same per-level
/// round counts the app ships with: three rounds by default, five at the top
/// `abc-order` levels, and one for memory and the three hygiene games.
@MainActor @Suite struct GameSessionTests {
    // MARK: - Fixtures

    private func makeSession(
        _ gameID: String,
        level levelNumber: Int,
        progress: Lumi.Progress = Lumi.Progress()
    ) throws -> GameSession {
        let pack = try GeneratedPack.pack("en")
        let game = try #require(pack.games.first { $0.id == gameID }, "missing game \(gameID)")
        let level = try #require(
            game.levels.first { $0.level == levelNumber },
            "missing level \(levelNumber) in \(gameID)"
        )
        return GameSession(game: game, level: level, progress: progress)
    }

    /// The canonical solved token for a round, derived independently from the
    /// payload so the test does not reuse the production helper.
    private func solvedToken(for round: RoundContent) -> String {
        switch round.payload {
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

    private func answerCorrectly(_ session: GameSession) throws {
        let round = try #require(session.currentRound)
        session.answer(solvedToken(for: round))
    }

    // MARK: - Pips follow the real round count

    @Test func pipsReflectEachLevelsActualRoundCount() throws {
        let long = try makeSession("abc-order", level: 9)
        #expect(long.pips.count == 5)
        #expect(long.pips.allSatisfy { !$0 })

        let short = try makeSession("memory", level: 1)
        #expect(short.pips.count == 1)

        let standard = try makeSession("count-fruit", level: 1)
        #expect(standard.pips.count == 3)
    }

    // MARK: - Clearing a level

    @Test(arguments: [
        ("count-fruit", 3),
        ("abc-order", 5),
        ("wash-hands", 1)
    ])
    func everyRoundInALevelClearsIt(gameID: String, expectedRounds: Int) throws {
        let session = try makeSession(gameID, level: gameID == "abc-order" ? 9 : 1)
        #expect(session.pips.count == expectedRounds)

        var completedLevels: [Int] = []
        session.onLevelComplete = { completedLevels.append($0) }

        for index in 0..<expectedRounds {
            #expect(session.phase == .playing)
            #expect(session.roundIndex == index)
            try answerCorrectly(session)
            #expect(session.phase == .correct)
            #expect(session.pips[index])
            session.next()
        }

        #expect(session.phase == .levelComplete)
        #expect(completedLevels == [session.level.level])
        #expect(session.progress.cleared[gameID] == session.level.level)
        #expect(session.pips.allSatisfy { $0 })
    }

    @Test func onLevelCompleteFiresOnlyOncePerCompletedLevel() throws {
        let session = try makeSession("count-fruit", level: 1)
        var calls = 0
        session.onLevelComplete = { _ in calls += 1 }

        for _ in 0..<3 {
            try answerCorrectly(session)
            session.next()
        }

        #expect(session.phase == .levelComplete)
        #expect(calls == 1)

        // Further `next()` calls after completion are inert.
        session.next()
        session.next()
        #expect(calls == 1)
        #expect(session.phase == .levelComplete)
    }

    // MARK: - Correct and wrong

    @Test func correctAnswerDoesNotAdvanceUntilNextIsCalled() throws {
        let session = try makeSession("count-fruit", level: 1)
        let firstRound = session.currentRound?.id

        try answerCorrectly(session)

        #expect(session.phase == .correct)
        #expect(session.roundIndex == 0)
        #expect(session.currentRound?.id == firstRound)
        #expect(session.pips == [true, false, false])

        session.next()
        #expect(session.phase == .playing)
        #expect(session.roundIndex == 1)
        #expect(session.currentRound?.id != firstRound)
    }

    @Test func wrongAnswerNeverAdvances() throws {
        let session = try makeSession("count-fruit", level: 1)
        let firstRound = session.currentRound?.id

        session.answer("__definitely-not-an-option__")

        #expect(session.phase == .wrong)
        #expect(session.roundIndex == 0)
        #expect(session.currentRound?.id == firstRound)
        #expect(session.pips == [false, false, false])
        #expect(session.misses == 1)

        // `next()` only advances a correct answer.
        session.next()
        #expect(session.roundIndex == 0)
        #expect(session.phase == .wrong)

        // A later correct answer recovers the round.
        try answerCorrectly(session)
        #expect(session.phase == .correct)
        #expect(session.pips[0])
    }

    @Test func answerIsIgnoredAfterTheLevelIsComplete() throws {
        let session = try makeSession("wash-hands", level: 1)
        var calls = 0
        session.onLevelComplete = { _ in calls += 1 }

        try answerCorrectly(session)
        session.next()
        #expect(session.phase == .levelComplete)

        session.answer("anything")
        #expect(session.phase == .levelComplete)
        #expect(session.roundIndex == 0)
        #expect(calls == 1)
    }

    // MARK: - Hints

    @Test func hintThresholdsMatchTheWeb() {
        #expect(HintRules.stage(misses: 0, manualHints: 0, idle: false) == 0)
        #expect(HintRules.stage(misses: 1, manualHints: 0, idle: false) == 0)
        #expect(HintRules.stage(misses: 2, manualHints: 0, idle: false) == 1)
        #expect(HintRules.stage(misses: 0, manualHints: 1, idle: false) == 1)
        #expect(HintRules.stage(misses: 0, manualHints: 0, idle: true) == 1)
        #expect(HintRules.stage(misses: 4, manualHints: 0, idle: false) == 2)
        #expect(HintRules.stage(misses: 0, manualHints: 2, idle: false) == 2)
        #expect(HintRules.stage(misses: 3, manualHints: 1, idle: false) == 1)
    }

    @Test func twoMissesShowHintOneAndFourMissesRevealTheAnswer() throws {
        let session = try makeSession("count-fruit", level: 1)
        let answer = try #require(session.currentRound).correctAnswerToken

        session.answer("__wrong__")
        #expect(session.hintStage == 0)
        #expect(session.hintText == nil)

        session.answer("__wrong__")
        #expect(session.hintStage == 1)
        #expect(session.hintText == session.currentRound?.hint?.text)
        #expect(session.hintAnswer == nil, "stage one must not reveal the answer")

        session.answer("__wrong__")
        #expect(session.hintStage == 1)

        session.answer("__wrong__")
        #expect(session.hintStage == 2)
        #expect(session.hintAnswer == answer, "stage two exposes the answer")
    }

    @Test func twoManualHintsRevealTheAnswer() throws {
        let session = try makeSession("count-fruit", level: 1)
        let answer = try #require(session.currentRound).correctAnswerToken

        session.requestHint()
        #expect(session.hintStage == 1)
        #expect(session.hintAnswer == nil)

        session.requestHint()
        #expect(session.hintStage == 2)
        #expect(session.hintAnswer == answer)
    }

    @Test func idleHintShowsStageOne() throws {
        let session = try makeSession("count-fruit", level: 1)

        session.markIdle()

        #expect(session.hintStage == 1)
        #expect(session.hintAnswer == nil)
    }

    @Test func advancingToTheNextRoundResetsHints() throws {
        let session = try makeSession("count-fruit", level: 1)

        for _ in 0..<4 { session.answer("__wrong__") }
        session.requestHint()
        #expect(session.hintStage == 2)

        try answerCorrectly(session)
        session.next()

        #expect(session.roundIndex == 1)
        #expect(session.misses == 0)
        #expect(session.manualHints == 0)
        #expect(session.hintStage == 0)
        #expect(session.hintText == nil)
        #expect(session.hintAnswer == nil)
        #expect(session.pips == [true, false, false])
    }

    // MARK: - Replay

    @Test func replayResetsPipsMissesHintsAndRoundIndex() throws {
        let session = try makeSession("count-fruit", level: 1)

        try answerCorrectly(session)
        session.next()
        session.answer("__wrong__")
        session.requestHint()
        session.markIdle()

        #expect(session.roundIndex == 1)
        #expect(session.pips == [true, false, false])
        #expect(session.hintStage > 0)

        session.replay()

        #expect(session.roundIndex == 0)
        #expect(session.pips == [false, false, false])
        #expect(session.misses == 0)
        #expect(session.manualHints == 0)
        #expect(session.hintStage == 0)
        #expect(session.phase == .playing)
    }

    @Test func replayAfterCompletionCanCompleteTheLevelAgain() throws {
        let session = try makeSession("count-fruit", level: 1)
        var completedLevels: [Int] = []
        session.onLevelComplete = { completedLevels.append($0) }

        for _ in 0..<3 {
            try answerCorrectly(session)
            session.next()
        }
        #expect(session.phase == .levelComplete)
        #expect(completedLevels == [1])

        session.replay()
        for _ in 0..<3 {
            try answerCorrectly(session)
            session.next()
        }

        #expect(session.phase == .levelComplete)
        #expect(completedLevels == [1, 1], "one callback per completion")
    }

    // MARK: - Navigation seam

    @Test func nextLevelFollowsTheGameAndStopsAtTheLastLevel() throws {
        let first = try makeSession("count-fruit", level: 1)
        #expect(first.nextLevel == 2)

        let last = try makeSession("count-fruit", level: 10)
        #expect(last.nextLevel == nil)
    }
}
