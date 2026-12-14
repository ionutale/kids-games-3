import Foundation
import Testing
@testable import Lumi

/// The sequence engine over the real generated packs: order steps, the
/// small-big pile grouping, the days/months fill board, the shell integration
/// and the level-completion hand-off.
@MainActor
@Suite struct SequenceTests {
    // MARK: - Fixtures

    private func game(_ id: String, in pack: ContentPack) throws -> GameContent {
        try #require(pack.games.first { $0.id == id }, "missing game \(id)")
    }

    private func level(_ number: Int, of gameID: String, in pack: ContentPack) throws -> LevelContent {
        let game = try game(gameID, in: pack)
        return try #require(
            game.levels.first { $0.level == number },
            "missing level \(number) in \(gameID)"
        )
    }

    private func sequenceEntries(
        in pack: ContentPack
    ) -> [(game: GameContent, level: LevelContent, round: RoundContent)] {
        pack.games.flatMap { game in
            game.levels.flatMap { level in
                level.rounds.compactMap { round in
                    guard case .sequence = round.payload else { return nil }
                    return (game, level, round)
                }
            }
        }
    }

    private func sequencePayload(_ round: RoundContent) throws -> SequencePayload {
        guard case .sequence(let payload) = round.payload else {
            Issue.record("\(round.id) is not a sequence round")
            throw SequenceFixtureError.notSequence
        }
        return payload
    }

    private enum SequenceFixtureError: Error {
        case notSequence
    }

    /// Builds a one-round pack from a real fill round with a mutated scene.
    private func malformedFillPack(
        gameID: String = "days-week",
        level levelNumber: Int = 6,
        mutateScene: (inout [SceneItem]) -> Void
    ) throws -> ContentPack {
        let pack = try GeneratedPack.pack("en")
        let game = try game(gameID, in: pack)
        let level = try level(levelNumber, of: gameID, in: pack)
        let round = try #require(level.rounds.first)

        var items = round.scene.items
        mutateScene(&items)

        let scene = SceneSpec(
            layout: round.scene.layout,
            assetKey: round.scene.assetKey,
            items: items,
            background: round.scene.background
        )
        let brokenRound = RoundContent(
            id: round.id,
            prompt: round.prompt,
            voiceKey: round.voiceKey,
            hint: round.hint,
            scene: scene,
            payload: round.payload
        )
        let brokenLevel = LevelContent(level: level.level, rounds: [brokenRound])
        let brokenGame = GameContent(
            id: game.id,
            area: game.area,
            isFree: game.isFree,
            title: game.title,
            kind: game.kind,
            levels: [brokenLevel]
        )
        return ContentPack(
            schemaVersion: pack.schemaVersion,
            locale: pack.locale,
            games: [brokenGame],
            ui: pack.ui
        )
    }

    private final class Recorder {
        var feedback: [GameFeedback] = []
        var voices: [String] = []
        var completedLevels: [Int] = []
    }

    private func makeShell(
        gameID: String,
        level levelNumber: Int = 1
    ) throws -> (shell: GameShellModel, recorder: Recorder, game: GameContent, level: LevelContent) {
        let pack = try GeneratedPack.pack("en")
        let game = try game(gameID, in: pack)
        let level = try level(levelNumber, of: gameID, in: pack)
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

    /// Solves the current round with the real sequence engine.
    @discardableResult
    private func solveCurrentRound(_ shell: GameShellModel) throws -> SequenceSession {
        let round = try #require(shell.currentRound)
        let session = SequenceSession(round: round)

        switch session.mode {
        case .order:
            for (index, id) in session.correctOrder.enumerated() {
                let outcome = session.tapItem(id: id)
                #expect(
                    outcome == (index == session.correctOrder.count - 1 ? .solved : .placed),
                    "\(round.id) step \(index)"
                )
            }
        case .fill:
            for slot in session.slots {
                let outcome = session.drop(itemID: slot.expectedID, onSlot: slot.id)
                #expect(outcome != .wrong, "\(round.id) slot \(slot.id)")
            }
        }

        #expect(session.isSolved)
        return session
    }

    // MARK: - Content shapes

    @Test func everyPackContainsOnlyTheThreeSequenceShapes() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            let entries = sequenceEntries(in: pack)

            #expect(entries.count == 90, "\(locale) sequence round count")
            #expect(entries.filter { $0.game.id == "small-big" }.count == 30, "\(locale) small-big")
            #expect(
                entries.filter { ["wash-hands", "brush-teeth", "bath"].contains($0.game.id) }.count == 30,
                "\(locale) hygiene steps"
            )
            #expect(
                entries.filter { ["days-week", "months"].contains($0.game.id) }.count == 30,
                "\(locale) fill boards"
            )

            for entry in entries {
                let payload = try sequencePayload(entry.round)

                switch entry.game.id {
                case "small-big":
                    #expect(entry.round.scene.layout == .fruitGroup, "\(locale) \(entry.round.id)")
                    #expect(payload.mode == .order)
                    #expect(payload.slots == nil)
                    #expect(payload.items.allSatisfy { $0.id.hasPrefix("pile-") })
                    #expect(
                        Set(payload.items.map(\.id)) == Set(payload.correctOrder),
                        "\(locale) \(entry.round.id) order covers every pile"
                    )
                    for item in payload.items {
                        let fruits = entry.round.scene.items.filter {
                            SequencePileGrouping.pileID(forSceneItemID: $0.id) == item.id
                        }
                        #expect(!fruits.isEmpty, "\(locale) \(entry.round.id) \(item.id) has fruits")
                        #expect(
                            String(fruits.count) == item.label,
                            "\(locale) \(entry.round.id) \(item.id) count label"
                        )
                    }

                case "wash-hands", "brush-teeth", "bath":
                    #expect(entry.round.scene.layout == .image, "\(locale) \(entry.round.id)")
                    #expect(payload.mode == .order)
                    #expect(payload.slots == nil)
                    #expect(payload.items.count == payload.correctOrder.count)

                case "days-week", "months":
                    #expect(entry.round.scene.layout == .itemRow, "\(locale) \(entry.round.id)")
                    #expect(payload.mode == .fill)
                    #expect(payload.slots != nil)

                    let questions = entry.round.scene.items.filter { $0.label == "?" }
                    #expect(
                        questions.count == payload.correctOrder.count,
                        "\(locale) \(entry.round.id) '?' count matches correctOrder"
                    )
                    #expect(
                        entry.round.scene.items.allSatisfy {
                            $0.id.hasPrefix("board-day-") || $0.id.hasPrefix("board-month-")
                        },
                        "\(locale) \(entry.round.id) board ids"
                    )

                    let session = SequenceSession(round: entry.round)
                    #expect(
                        session.slots.map(\.id) == questions.map(\.id),
                        "\(locale) \(entry.round.id) slots pair the '?' items in board order"
                    )
                    #expect(
                        session.slots.map(\.expectedID) == payload.correctOrder,
                        "\(locale) \(entry.round.id) slot expectations follow correctOrder"
                    )
                    for slot in session.slots {
                        #expect(
                            payload.slots?.contains(slot.expectedID) == true,
                            "\(locale) \(entry.round.id) \(slot.expectedID) is a board slot"
                        )
                    }

                default:
                    Issue.record("\(locale) \(entry.round.id) has an unexpected sequence game \(entry.game.id)")
                }
            }
        }
    }

    // MARK: - Order

    @Test func washHandsAcceptsOnlyTheNextStepAndRanksWhatIsPlaced() throws {
        let pack = try GeneratedPack.pack("en")
        let round = try #require(try level(1, of: "wash-hands", in: pack).rounds.first)
        let payload = try sequencePayload(round)
        #expect(payload.correctOrder == ["wet", "soap", "dry"])

        let session = SequenceSession(round: round)

        #expect(session.tapItem(id: "dry") == .wrong)
        #expect(session.tapItem(id: "soap") == .wrong)
        #expect(session.placed.isEmpty, "a wrong tap never advances")
        #expect(session.orderRank(for: "dry") == nil)

        #expect(session.tapItem(id: "wet") == .placed)
        #expect(session.placed == ["wet"])
        #expect(session.orderRank(for: "wet") == 1)
        #expect(session.nextExpectedItemID == "soap")

        #expect(session.tapItem(id: "dry") == .wrong, "still waiting for soap")
        #expect(session.tapItem(id: "soap") == .placed)
        #expect(session.orderRank(for: "soap") == 2)
        #expect(session.tapItem(id: "dry") == .solved)
        #expect(session.isSolved)
        #expect(session.orderRank(for: "dry") == 3)

        session.reset()
        #expect(session.placed.isEmpty)
        #expect(session.orderRank(for: "wet") == nil)
        #expect(!session.isSolved)
        #expect(session.nextExpectedItemID == "wet")
    }

    @Test func smallBigLevelTwoOrdersPilesLeastToMostWithTheRealCounts() throws {
        let pack = try GeneratedPack.pack("en")
        let level = try level(2, of: "small-big", in: pack)
        let first = try #require(level.rounds.first)
        let firstPayload = try sequencePayload(first)
        #expect(firstPayload.correctOrder == ["pile-0", "pile-2", "pile-1"])

        let piles = SequencePileGrouping.groups(from: first.scene.items)
        #expect(piles.map(\.id) == ["pile-0", "pile-1", "pile-2"])
        #expect(piles.map(\.items.count) == [1, 4, 2])
        #expect(piles.map { String($0.items.count) } == firstPayload.items.compactMap(\.label))

        // The same grouping rule holds for every small-big round: the scene
        // pile size is the payload label and all fruits share the pile's art.
        let game = try game("small-big", in: pack)
        for round in game.levels.flatMap(\.rounds) {
            let payload = try sequencePayload(round)
            let groups = SequencePileGrouping.groups(from: round.scene.items)
            #expect(groups.map(\.id) == ["pile-0", "pile-1", "pile-2"], "\(round.id)")
            for group in groups {
                let item = try #require(payload.items.first { $0.id == group.id })
                #expect(String(group.items.count) == item.label, "\(round.id) \(group.id)")
                #expect(
                    group.items.allSatisfy { $0.art?.key == item.art?.key },
                    "\(round.id) \(group.id) art"
                )
            }
        }

        let session = SequenceSession(round: first)
        #expect(session.tapItem(id: "pile-1") == .wrong)
        for (index, id) in firstPayload.correctOrder.enumerated() {
            #expect(session.tapItem(id: id) == (index == 2 ? .solved : .placed))
        }
        #expect(session.isSolved)
    }

    @Test func everyOrderRoundSolvesInCorrectOrder() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            let rounds = sequenceEntries(in: pack)
                .filter { $0.round.payload.sequenceMode == .order }

            #expect(rounds.count == 60, "\(locale) order round count")

            for entry in rounds {
                let session = SequenceSession(round: entry.round)
                for (index, id) in session.correctOrder.enumerated() {
                    let outcome = session.tapItem(id: id)
                    #expect(
                        outcome == (index == session.correctOrder.count - 1 ? .solved : .placed),
                        "\(locale) \(entry.round.id) step \(index)"
                    )
                }
                #expect(session.isSolved, "\(locale) \(entry.round.id) solved")
            }
        }
    }

    // MARK: - Fill

    @Test func daysWeekLevelSixFillsTheTwoMissingDaysAndRejectsAWrongItem() throws {
        let pack = try GeneratedPack.pack("en")
        let round = try #require(try level(6, of: "days-week", in: pack).rounds.first)
        let payload = try sequencePayload(round)
        #expect(payload.correctOrder == ["mon", "wed"])

        let session = SequenceSession(round: round)
        #expect(session.slots.map(\.id) == ["board-day-mon", "board-day-wed"])
        #expect(session.slots.map(\.expectedID) == ["mon", "wed"])
        #expect(session.slots.map(\.sceneLabel) == ["?", "?"])

        // A wrong item never lands and the selection stays for another slot.
        session.selectItem(id: "wed")
        #expect(session.selectedItemID == "wed")
        #expect(session.tapSlot(slotID: "board-day-mon") == .wrong)
        #expect(!session.isSlotFilled("board-day-mon"))
        #expect(session.placedItemID(forSlot: "board-day-mon") == nil)
        #expect(session.selectedItemID == "wed", "a wrong tap keeps the selection")
        #expect(session.displayLabel(forSlot: "board-day-mon") == "?")

        #expect(session.tapSlot(slotID: "board-day-wed") == .placed)
        #expect(session.isSlotFilled("board-day-wed"))
        #expect(session.placedItemID(forSlot: "board-day-wed") == "wed")
        #expect(session.displayLabel(forSlot: "board-day-wed") == "Wednesday")
        #expect(session.isItemUsed("wed"))
        #expect(session.selectedItemID == nil, "a successful placement clears the selection")

        // No selection is ignored, never placed.
        #expect(session.tapSlot(slotID: "board-day-mon") == .ignored)
        #expect(!session.isSlotFilled("board-day-mon"))

        session.selectItem(id: "mon")
        #expect(session.tapSlot(slotID: "board-day-mon") == .solved)
        #expect(session.isSolved)
        #expect(session.displayLabel(forSlot: "board-day-mon") == "Monday")
    }

    @Test func theFillDragPathReturnsTheSameOutcomes() throws {
        let pack = try GeneratedPack.pack("en")
        let round = try #require(try level(6, of: "days-week", in: pack).rounds.first)
        let session = SequenceSession(round: round)

        #expect(session.drop(itemID: "wed", onSlot: "board-day-mon") == .wrong)
        #expect(!session.isSlotFilled("board-day-mon"))
        #expect(session.drop(itemID: "mon", onSlot: "board-day-mon") == .placed)
        #expect(session.isSlotFilled("board-day-mon"))
        #expect(session.drop(itemID: "mon", onSlot: "board-day-wed") == .ignored, "used item")
        #expect(session.drop(itemID: "wed", onSlot: "board-day-wed") == .solved)
        #expect(session.isSolved)
    }

    @Test func validationRejectsAFillBoardWhoseQuestionCountDoesNotMatchCorrectOrder() throws {
        let broken = try malformedFillPack { items in
            guard let index = items.firstIndex(where: { $0.label == "?" }) else { return }
            let item = items[index]
            items[index] = SceneItem(
                id: item.id,
                art: item.art,
                label: "Monday",
                x: item.x,
                y: item.y,
                scale: item.scale
            )
        }

        do {
            try ContentValidation.validate(broken)
            Issue.record("validation must reject a fill board with one fewer '?' item")
        } catch let error as ContentError {
            let message = error.localizedDescription
            #expect(message.contains("'?'"))
            #expect(message.contains("expected fill items"))
        } catch {
            Issue.record("unexpected error \(error)")
        }
    }

    @Test func validationRejectsAFillQuestionSlotThatDoesNotMatchItsExpectedItem() throws {
        let broken = try malformedFillPack { items in
            guard let index = items.firstIndex(where: { $0.label == "?" }) else { return }
            let item = items[index]
            items[index] = SceneItem(
                id: "board-day-monx",
                art: item.art,
                label: "?",
                x: item.x,
                y: item.y,
                scale: item.scale
            )
        }

        do {
            try ContentValidation.validate(broken)
            Issue.record("validation must reject a '?' slot that is not the expected item's slot")
        } catch let error as ContentError {
            let message = error.localizedDescription
            #expect(message.contains("board-day-monx"))
            #expect(message.contains("must be"))
        } catch {
            Issue.record("unexpected error \(error)")
        }
    }

    @Test func theDaysWeekDecoyCannotBePlaced() throws {
        let pack = try GeneratedPack.pack("en")
        let round = try #require(try level(8, of: "days-week", in: pack).rounds.first)
        let payload = try sequencePayload(round)
        #expect(payload.items.map(\.id).contains("sat"))
        #expect(!payload.correctOrder.contains("sat"), "Saturday is the decoy")

        let session = SequenceSession(round: round)

        session.selectItem(id: "sat")
        for slot in session.slots {
            #expect(session.tapSlot(slotID: slot.id) == .wrong)
            #expect(!session.isSlotFilled(slot.id))
        }
        for slot in session.slots {
            #expect(session.drop(itemID: "sat", onSlot: slot.id) == .wrong)
            #expect(!session.isSlotFilled(slot.id))
        }
        #expect(!session.isItemUsed("sat"))
        #expect(!session.isSolved)
    }

    @Test func everyFillRoundSolvesWhenEachExpectedItemIsPlacedInItsSlot() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            let entries = sequenceEntries(in: pack)
                .filter { $0.round.payload.sequenceMode == .fill }

            #expect(entries.count == 30, "\(locale) fill round count")

            for entry in entries {
                let payload = try sequencePayload(entry.round)
                let session = SequenceSession(round: entry.round)

                #expect(
                    session.slots.count == payload.correctOrder.count,
                    "\(locale) \(entry.round.id) '?' count equals correctOrder"
                )
                #expect(
                    session.slots.map(\.expectedID) == payload.correctOrder,
                    "\(locale) \(entry.round.id) expectations follow correctOrder"
                )

                for (index, slot) in session.slots.enumerated() {
                    let outcome = session.drop(itemID: slot.expectedID, onSlot: slot.id)
                    #expect(
                        outcome == (index == session.slots.count - 1 ? .solved : .placed),
                        "\(locale) \(entry.round.id) slot \(slot.id)"
                    )
                    #expect(session.isSlotFilled(slot.id))
                    #expect(session.isItemUsed(slot.expectedID))
                }

                #expect(session.isSolved, "\(locale) \(entry.round.id) solved")
                #expect(session.nextExpectedItemID == nil)
                #expect(session.nextExpectedSlotID == nil)
            }
        }
    }

    // MARK: - GameSession completion

    @Test func completingAllSmallBigRoundsWinsTheLevelExactlyOnce() throws {
        let pack = try GeneratedPack.pack("en")
        let game = try game("small-big", in: pack)
        let levelOne = try level(1, of: "small-big", in: pack)
        #expect(levelOne.rounds.count == 3)

        let session = GameSession(game: game, level: levelOne, progress: Lumi.Progress())
        var completions: [Int] = []
        session.onLevelComplete = { completions.append($0) }

        for index in 0..<levelOne.rounds.count {
            let round = try #require(session.currentRound)
            let engine = SequenceSession(round: round)
            for id in engine.correctOrder {
                _ = engine.tapItem(id: id)
            }
            #expect(engine.isSolved)

            session.answer(isCorrect: true)
            #expect(session.phase == .correct)
            session.next()

            if index < levelOne.rounds.count - 1 {
                #expect(session.phase == .playing)
            }
        }

        #expect(session.phase == .levelComplete)
        #expect(session.pips == [true, true, true])
        #expect(completions == [1])
        #expect(session.progress.clearedLevels(for: "small-big") == 1)

        // Completion is inert: another next/answer cannot fire again.
        session.next()
        session.answer(isCorrect: true)
        #expect(completions == [1])
    }

    // MARK: - Shell integration

    @Test func theShellRoutesSequenceRoundsAndKeepsChoicePayloadNil() throws {
        let (shell, _, _, _) = try makeShell(gameID: "wash-hands")

        let payload = try #require(shell.sequencePayload)
        #expect(payload.mode == .order)
        #expect(shell.choicePayload == nil)
        #expect(shell.currentRound?.payload.kind == .sequence)
    }

    @Test func answerSequenceUsesTheChoiceFeedbackAndVoice() throws {
        let (shell, recorder, _, _) = try makeShell(gameID: "wash-hands")

        shell.answerSequence(isCorrect: false)
        #expect(shell.phase == .wrong)
        #expect(shell.feedback == .wrong)
        #expect(recorder.feedback == [.wrong])
        #expect(recorder.voices == ["tryAgain"])
        #expect(shell.roundIndex == 0)
        #expect(shell.pips == [false])

        shell.answerSequence(isCorrect: true)
        #expect(shell.phase == .correct)
        #expect(shell.feedback == .correct)
        #expect(recorder.feedback == [.wrong, .correct])
        #expect(recorder.voices == ["tryAgain", "correctTap"])
        #expect(shell.roundIndex == 0, "the shell never auto-advances")
        #expect(shell.pips == [true])

        shell.advance()
        #expect(shell.phase == .levelComplete)
        #expect(shell.feedback == .win)
        #expect(recorder.voices.last == "levelComplete")
    }

    @Test func aSolvedSequenceRoundCompletesTheLevelAndIgnoresExtraAnswers() throws {
        let (shell, recorder, _, _) = try makeShell(gameID: "small-big", level: 1)

        for _ in 0..<3 {
            try solveCurrentRound(shell)
            shell.answerSequence(isCorrect: true)
            shell.advance()
        }

        #expect(shell.phase == .levelComplete)
        #expect(shell.feedback == .win)
        #expect(recorder.completedLevels == [1])
        #expect(recorder.feedback.filter { $0 == .win }.count == 1)

        shell.answerSequence(isCorrect: true)
        shell.answerSequence(isCorrect: false)
        shell.advance()
        #expect(recorder.completedLevels == [1])
        #expect(recorder.feedback.filter { $0 == .win }.count == 1)
    }

    @Test func aCorrectPartialStepClearsTheWrongFeedback() throws {
        let (shell, _, _, _) = try makeShell(gameID: "wash-hands")

        shell.answerSequence(isCorrect: false)
        #expect(shell.phase == .wrong)
        #expect(shell.feedback == .wrong)

        shell.acknowledgeSequencePlacement()
        #expect(shell.feedback == nil, "the try-again overlay clears as the child recovers")
        #expect(shell.phase == .wrong, "the round is still recoverable")

        shell.answerSequence(isCorrect: true)
        #expect(shell.phase == .correct)
    }
}

private extension RoundPayload {
    /// The mode of a sequence payload, or nil for every other kind. Keeps the
    /// content-shape test readable without an `if case` in every filter.
    var sequenceMode: SequenceMode? {
        guard case .sequence(let payload) = self else { return nil }
        return payload.mode
    }
}
