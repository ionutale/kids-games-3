import Foundation
import Testing
@testable import Lumi

/// The sort, memory, jigsaw and spell engines over the real generated packs:
/// every shipped round, the four pure session models, the shared `GameSession`
/// miss seam and the `GameShellModel` feedback/replay integration.
@MainActor
@Suite struct SpecialGamesTests {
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

    private struct Entry {
        let game: GameContent
        let level: LevelContent
        let round: RoundContent
    }

    /// Every round of one payload kind, across every game in the pack.
    private func entries(
        of kind: GameKind,
        in pack: ContentPack
    ) -> [Entry] {
        pack.games.flatMap { game in
            game.levels.flatMap { level in
                level.rounds.compactMap { round in
                    guard round.payload.kind == kind else { return nil }
                    return Entry(game: game, level: level, round: round)
                }
            }
        }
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

    private func sortPayload(_ round: RoundContent) throws -> SortPayload {
        guard case .sort(let payload) = round.payload else {
            Issue.record("\(round.id) is not a sort round")
            throw FixtureError.wrongKind
        }
        return payload
    }

    private func memoryPayload(_ round: RoundContent) throws -> MemoryPayload {
        guard case .memory(let payload) = round.payload else {
            Issue.record("\(round.id) is not a memory round")
            throw FixtureError.wrongKind
        }
        return payload
    }

    private func jigsawPayload(_ round: RoundContent) throws -> JigsawPayload {
        guard case .jigsaw(let payload) = round.payload else {
            Issue.record("\(round.id) is not a jigsaw round")
            throw FixtureError.wrongKind
        }
        return payload
    }

    private func spellPayload(_ round: RoundContent) throws -> SpellPayload {
        guard case .spell(let payload) = round.payload else {
            Issue.record("\(round.id) is not a spell round")
            throw FixtureError.wrongKind
        }
        return payload
    }

    private enum FixtureError: Error {
        case wrongKind
    }

    /// The payload's cards grouped by `pairID`, in first-appearance order.
    private func pairs(in payload: MemoryPayload) -> [[MemoryCard]] {
        var order: [String] = []
        var grouped: [String: [MemoryCard]] = [:]

        for card in payload.cards {
            if grouped[card.pairID] == nil {
                order.append(card.pairID)
            }
            grouped[card.pairID, default: []].append(card)
        }

        return order.compactMap { grouped[$0] }
    }

    /// Matches every pair in one memory round.
    @discardableResult
    private func solveMemory(_ session: MemorySession) -> MemorySession.Outcome {
        let groups = pairs(in: session.payload)
        var last: MemorySession.Outcome = .ignored

        for group in groups {
            for id in group.map(\.id) {
                last = session.tapCard(id: id)
            }
        }

        return last
    }

    private func solveSort(_ session: SortSession) {
        for item in session.items {
            guard let bucket = session.payload.correctBucket[item.id] else { continue }
            _ = session.drop(itemID: item.id, inBucket: bucket)
        }
    }

    private func solveJigsaw(_ session: JigsawSession) {
        for piece in session.pieces {
            _ = session.drop(pieceID: piece.id, onSlot: piece.slotID)
        }
    }

    private func solveSpell(_ session: SpellSession) {
        while let next = session.nextLetter {
            guard let tile = session.tiles.first(where: {
                !session.isTileUsed($0.id) && $0.letter == next
            }) else { return }
            _ = session.tapTile(id: tile.id)
        }
    }

    /// Solves the shell's current round with the real engine for its payload.
    private func solveCurrentRound(_ shell: GameShellModel) throws {
        let round = try #require(shell.currentRound)

        switch round.payload {
        case .sort:
            let session = SortSession(round: round)
            solveSort(session)
            #expect(session.isSolved, "\(round.id) sort solved")
        case .memory:
            let session = MemorySession(round: round)
            #expect(solveMemory(session) == .solved, "\(round.id) memory solved")
            #expect(session.isSolved)
        case .jigsaw:
            let session = JigsawSession(round: round)
            solveJigsaw(session)
            #expect(session.isSolved, "\(round.id) jigsaw solved")
        case .spell:
            let session = SpellSession(round: round)
            solveSpell(session)
            #expect(session.isSolved, "\(round.id) spell solved")
        case .choice, .sequence:
            Issue.record("\(round.id) is not a special round")
        }
    }

    // MARK: - Content shapes

    @Test func everyPackContainsTheExpectedSpecialShapes() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            let sorts = entries(of: .sort, in: pack)
            let memories = entries(of: .memory, in: pack)
            let jigsaws = entries(of: .jigsaw, in: pack)
            let spells = entries(of: .spell, in: pack)

            #expect(sorts.count == 90, "\(locale) sort round count")
            #expect(memories.count == 10, "\(locale) memory round count")
            #expect(jigsaws.count == 30, "\(locale) jigsaw round count")
            #expect(spells.count == 30, "\(locale) spell round count")

            for entry in sorts {
                let payload = try sortPayload(entry.round)
                #expect(!payload.items.isEmpty)
                #expect(!payload.buckets.isEmpty)
                #expect(Set(payload.correctBucket.keys) == Set(payload.items.map(\.id)))
                for item in payload.items {
                    #expect(item.art != nil, "\(locale) \(entry.round.id) \(item.id) art")
                    if entry.game.id != "recycle-sort" {
                        #expect(
                            item.accessibilityLabel != nil,
                            "\(locale) \(entry.round.id) \(item.id) accessibility label"
                        )
                    }
                }
            }

            for entry in memories {
                let payload = try memoryPayload(entry.round)
                #expect((4...16).contains(payload.cards.count), "\(locale) \(entry.round.id) cards")
                #expect(payload.cards.count == payload.pairs * 2)
                #expect((2...4).contains(payload.columns), "\(locale) \(entry.round.id) columns")
            }

            for entry in jigsaws {
                let payload = try jigsawPayload(entry.round)
                #expect(payload.board.slotIDs.count == payload.board.columns * payload.board.rows)
                #expect(payload.pieces.count == payload.board.slotIDs.count)
                #expect(Set(payload.pieces.map(\.slotID)) == Set(payload.board.slotIDs))
            }

            for entry in spells {
                let payload = try spellPayload(entry.round)
                #expect(payload.letters.joined().lowercased() == payload.word.lowercased())
                #expect(payload.tray.count >= payload.letters.count)
            }
        }
    }

    // MARK: - Sort

    @Test func everySortRoundSolvesWhenEveryItemReachesItsBucket() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            let sorts = entries(of: .sort, in: pack)

            for entry in sorts {
                let payload = try sortPayload(entry.round)
                let session = SortSession(round: entry.round)
                #expect(!session.isSolved, "\(locale) \(entry.round.id) starts unsolved")

                for (index, item) in payload.items.enumerated() {
                    let correct = try #require(payload.correctBucket[item.id])
                    let wrong = try #require(
                        payload.buckets.first { $0.id != correct }?.id,
                        "\(entry.round.id) needs a second bucket"
                    )

                    #expect(
                        session.drop(itemID: item.id, inBucket: wrong) == .wrong,
                        "\(locale) \(entry.round.id) \(item.id) wrong bucket"
                    )
                    #expect(!session.isItemPlaced(item.id))
                    #expect(session.placedBucket(forItem: item.id) == nil)

                    let outcome = session.drop(itemID: item.id, inBucket: correct)
                    #expect(
                        outcome == (index == payload.items.count - 1 ? .solved : .placed),
                        "\(locale) \(entry.round.id) \(item.id) correct bucket"
                    )
                    #expect(session.isItemPlaced(item.id))
                    #expect(session.placedBucket(forItem: item.id) == correct)
                }

                #expect(session.isSolved, "\(locale) \(entry.round.id) solved")
                #expect(session.hintItemID == nil)
                #expect(session.hintBucketID == nil)
            }
        }
    }

    @Test func everySortRoundHintsAtTheFirstUnplacedItemAndItsBucket() throws {
        let pack = try GeneratedPack.pack("en")

        for entry in entries(of: .sort, in: pack) {
            let payload = try sortPayload(entry.round)
            let session = SortSession(round: entry.round)

            for item in payload.items {
                #expect(session.hintItemID == item.id, "\(entry.round.id) hint item")
                #expect(
                    session.hintBucketID == payload.correctBucket[item.id],
                    "\(entry.round.id) hint bucket"
                )
                session.selectItem(id: item.id)
                #expect(session.selectedItemID == item.id)
                let bucket = try #require(payload.correctBucket[item.id])
                _ = session.tapBucket(id: bucket)
                #expect(session.selectedItemID == nil)
            }

            #expect(session.isSolved)
            #expect(session.hintItemID == nil)
        }
    }

    @Test func sortTapPlacesOnlyTheCorrectBucketAndKeepsAWrongSelection() throws {
        let pack = try GeneratedPack.pack("en")
        let round = try #require(try level(1, of: "sort-color", in: pack).rounds.first)
        let payload = try sortPayload(round)
        let item = try #require(payload.items.first)
        let correct = try #require(payload.correctBucket[item.id])
        let wrong = try #require(payload.buckets.first { $0.id != correct }?.id)

        let session = SortSession(round: round)
        #expect(session.tapBucket(id: correct) == .ignored, "no selection")

        session.selectItem(id: item.id)
        #expect(session.selectedItemID == item.id)
        #expect(session.tapBucket(id: wrong) == .wrong)
        #expect(!session.isItemPlaced(item.id))
        #expect(session.selectedItemID == item.id, "a wrong bucket keeps the selection")

        #expect(session.tapBucket(id: correct) == .placed)
        #expect(session.selectedItemID == nil)
        #expect(session.placedBucket(forItem: item.id) == correct)

        session.reset()
        #expect(!session.isItemPlaced(item.id))
        #expect(session.hintItemID == item.id)
        #expect(!session.isSolved)
    }

    // MARK: - Memory

    @Test func everyMemoryRoundSolvesWhenEveryPairIsMatched() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)

            for entry in entries(of: .memory, in: pack) {
                let payload = try memoryPayload(entry.round)
                let session = MemorySession(round: entry.round)
                let groups = pairs(in: payload)
                #expect(groups.count == payload.pairs || groups.count == payload.cards.count / 2)

                for (index, group) in groups.enumerated() {
                    #expect(
                        session.hintCardIDs == group.map(\.id),
                        "\(locale) \(entry.round.id) hint pair \(index)"
                    )

                    for (cardIndex, card) in group.enumerated() {
                        let outcome = session.tapCard(id: card.id)
                        if cardIndex == 0 {
                            #expect(outcome == .first, "\(locale) \(entry.round.id) first card")
                        } else if index == groups.count - 1 {
                            #expect(outcome == .solved, "\(locale) \(entry.round.id) last card")
                        } else {
                            #expect(outcome == .match, "\(locale) \(entry.round.id) match")
                        }
                        #expect(session.isFaceUp(card.id))
                    }

                    for card in group {
                        #expect(session.isMatched(card.id))
                    }
                }

                #expect(session.isSolved)
                #expect(session.hintCardIDs.isEmpty)
            }
        }
    }

    @Test func memoryMismatchStaysFaceUpUntilFlipBack() throws {
        let pack = try GeneratedPack.pack("en")
        let round = try #require(try level(1, of: "memory", in: pack).rounds.first)
        let payload = try memoryPayload(round)
        let first = try #require(payload.cards.first)
        let other = try #require(payload.cards.first { $0.pairID != first.pairID })
        let third = try #require(
            payload.cards.first { $0.id != first.id && $0.id != other.id }
        )

        let session = MemorySession(round: round)
        #expect(session.tapCard(id: first.id) == .first)
        #expect(session.tapCard(id: other.id) == .mismatch)
        #expect(session.isFaceUp(first.id))
        #expect(session.isFaceUp(other.id))
        #expect(!session.isMatched(first.id))
        #expect(session.tapCard(id: third.id) == .ignored, "no third card while two are up")

        session.flipBack()
        #expect(!session.isFaceUp(first.id))
        #expect(!session.isFaceUp(other.id))
        #expect(session.hintCardIDs == pairs(in: payload).first?.map(\.id))

        session.reset()
        for card in payload.cards {
            #expect(!session.isFaceUp(card.id))
            #expect(!session.isMatched(card.id))
        }
        #expect(!session.isSolved)
    }

    // MARK: - Jigsaw

    @Test func everyJigsawRoundSolvesWhenEveryPieceReachesItsSlot() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)

            for entry in entries(of: .jigsaw, in: pack) {
                let payload = try jigsawPayload(entry.round)
                let session = JigsawSession(round: entry.round)
                let first = try #require(payload.pieces.first)
                let wrongSlot = try #require(payload.board.slotIDs.first { $0 != first.slotID })

                #expect(
                    session.drop(pieceID: first.id, onSlot: wrongSlot) == .wrong,
                    "\(locale) \(entry.round.id) wrong slot"
                )
                #expect(!session.isPiecePlaced(first.id))
                #expect(session.placedPieceID(forSlot: wrongSlot) == nil)

                for (index, piece) in payload.pieces.enumerated() {
                    let outcome = session.drop(pieceID: piece.id, onSlot: piece.slotID)
                    #expect(
                        outcome == (index == payload.pieces.count - 1 ? .solved : .placed),
                        "\(locale) \(entry.round.id) \(piece.id)"
                    )
                    #expect(session.isPiecePlaced(piece.id))
                    #expect(session.placedPieceID(forSlot: piece.slotID) == piece.id)
                }

                #expect(session.isSolved)
                #expect(session.hintPieceID == nil)
                #expect(session.hintSlotID == nil)
            }
        }
    }

    @Test func everyJigsawRoundHintsAtTheNextPieceAndItsSlot() throws {
        let pack = try GeneratedPack.pack("en")

        for entry in entries(of: .jigsaw, in: pack) {
            let payload = try jigsawPayload(entry.round)
            let session = JigsawSession(round: entry.round)

            for piece in payload.pieces {
                #expect(session.hintPieceID == piece.id, "\(entry.round.id) hint piece")
                #expect(session.hintSlotID == piece.slotID, "\(entry.round.id) hint slot")
                session.selectPiece(id: piece.id)
                #expect(session.selectedPieceID == piece.id)
                let outcome = session.tapSlot(slotID: piece.slotID)
                #expect(outcome == (piece.id == payload.pieces.last?.id ? .solved : .placed))
                #expect(session.selectedPieceID == nil)
            }

            #expect(session.isSolved)

            session.reset()
            #expect(!session.isSolved)
            #expect(session.hintPieceID == payload.pieces.first?.id)
        }
    }

    @Test func everyJigsawBoardHasSquareGeometryAndExactFragmentCells() throws {
        let pack = try GeneratedPack.pack("en")

        for entry in entries(of: .jigsaw, in: pack) {
            let payload = try jigsawPayload(entry.round)
            let model = JigsawSceneModel(payload: payload)
            let canvas = CGSize(width: 480, height: 480)
            let geometry = try #require(
                JigsawBoardGeometry(
                    columns: payload.board.columns,
                    rows: payload.board.rows,
                    in: canvas
                ),
                "\(entry.round.id) geometry"
            )

            #expect(abs(geometry.boardFrame.width - geometry.boardFrame.height) < 0.001)
            #expect(
                abs(geometry.cellWidth - geometry.boardSide / CGFloat(payload.board.columns)) < 0.001
            )
            #expect(
                abs(geometry.cellHeight - geometry.boardSide / CGFloat(payload.board.rows)) < 0.001
            )

            var union = CGRect.null
            for (index, slotID) in payload.board.slotIDs.enumerated() {
                let position = model.coordinate(forSlot: slotID, at: index)
                let frame = geometry.frame(row: position.row, column: position.column)
                union = union.union(frame)
            }
            #expect(abs(union.minX - geometry.boardFrame.minX) < 0.001)
            #expect(abs(union.minY - geometry.boardFrame.minY) < 0.001)
            #expect(abs(union.width - geometry.boardFrame.width) < 0.001)
            #expect(abs(union.height - geometry.boardFrame.height) < 0.001)

            let expectedAspect = CGFloat(payload.board.rows) / CGFloat(payload.board.columns)
            for piece in payload.pieces {
                let key = try #require(piece.art?.key, "\(entry.round.id) \(piece.id) art")
                let image = try #require(ArtCatalog.image(for: key), "\(entry.round.id) \(key)")
                let actualAspect = image.size.width / image.size.height
                #expect(
                    abs(actualAspect - expectedAspect) < 0.03,
                    "\(entry.round.id) \(key) aspect \(actualAspect) vs \(expectedAspect)"
                )
            }
        }
    }

    // MARK: - Spell

    @Test func compactJigsawBoardsKeepEverySlotAtLeastTheTapTarget() throws {
        let pack = try GeneratedPack.pack("en")
        let jigsaws = entries(of: .jigsaw, in: pack)
        let compactWidths: [CGFloat] = [320, 360, 393, 402, 440]

        for entry in jigsaws {
            let payload = try jigsawPayload(entry.round)
            let model = JigsawSceneModel(payload: payload)

            for width in compactWidths {
                let available = width - 40
                let layout = try #require(
                    JigsawBoardLayout(
                        columns: payload.board.columns,
                        rows: payload.board.rows,
                        availableWidth: available,
                        maximumWidth: 480,
                        minimumCell: Metrics.tapTarget
                    ),
                    "\(entry.round.id) at \(width)"
                )

                #expect(
                    layout.geometry.cellWidth >= Metrics.tapTarget - 0.001,
                    "\(entry.round.id) at \(width) cell width \(layout.geometry.cellWidth)"
                )
                #expect(
                    layout.geometry.cellHeight >= Metrics.tapTarget - 0.001,
                    "\(entry.round.id) at \(width) cell height \(layout.geometry.cellHeight)"
                )
                #expect(layout.canvasSide >= available - 0.001)
                #expect(layout.canvasSide >= layout.geometry.boardSide - 0.001)

                if payload.board.columns == 6, available < 384 {
                    #expect(layout.isScrollable(in: available), "a 6-column board scrolls")
                    #expect(layout.geometry.cellWidth >= Metrics.tapTarget - 0.001)
                }

                for (index, slotID) in payload.board.slotIDs.enumerated() {
                    let position = model.coordinate(forSlot: slotID, at: index)
                    let frame = layout.geometry.frame(
                        row: position.row,
                        column: position.column
                    )

                    #expect(frame.width >= Metrics.tapTarget - 0.001, "\(slotID) width")
                    #expect(frame.height >= Metrics.tapTarget - 0.001, "\(slotID) height")
                    #expect(frame.minX >= -0.001, "\(slotID) inside the canvas")
                    #expect(frame.minY >= -0.001, "\(slotID) inside the canvas")
                    #expect(frame.maxX <= layout.canvasSide + 0.001, "\(slotID) inside the canvas")
                    #expect(frame.maxY <= layout.canvasSide + 0.001, "\(slotID) inside the canvas")
                }
            }
        }
    }

    @Test func everySpellRoundSolvesWhenTheWordLettersAreTappedInOrder() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)

            for entry in entries(of: .spell, in: pack) {
                let payload = try spellPayload(entry.round)
                let session = SpellSession(round: entry.round)
                #expect(session.tiles.count == payload.tray.count)
                #expect(Set(session.tiles.map(\.id)).count == session.tiles.count)
                #expect(session.placedWord.isEmpty)
                #expect(session.nextLetter == payload.letters.first)

                for (index, letter) in payload.letters.enumerated() {
                    #expect(session.nextLetter == letter, "\(locale) \(entry.round.id) next")

                    let tile = try #require(
                        session.tiles.first {
                            !session.isTileUsed($0.id) && $0.letter == letter
                        },
                        "\(entry.round.id) tile for \(letter)"
                    )
                    let outcome = session.tapTile(id: tile.id)
                    #expect(
                        outcome == (index == payload.letters.count - 1 ? .solved : .placed),
                        "\(locale) \(entry.round.id) \(letter)"
                    )
                    #expect(session.isTileUsed(tile.id))
                    #expect(session.placedWord == String(payload.word.prefix(index + 1)))
                }

                #expect(session.isSolved)
                #expect(session.nextLetter == nil)
                #expect(session.placedWord == payload.word)
                #expect(session.hintTileIDs.isEmpty)

                session.reset()
                #expect(!session.isSolved)
                #expect(session.placedWord.isEmpty)
                #expect(session.hintTileIDs == session.tiles.filter {
                    $0.letter == payload.letters.first
                }.map(\.id))
            }
        }
    }

    @Test func aWrongSpellTileIsRejectedAndStaysInTheTray() throws {
        let pack = try GeneratedPack.pack("en")
        let entries = entries(of: .spell, in: pack)
        var checked = 0

        for entry in entries {
            let session = SpellSession(round: entry.round)
            guard let next = session.nextLetter,
                  let wrong = session.tiles.first(where: { $0.letter != next })
            else { continue }

            checked += 1
            let placedBefore = session.placedWord
            let hintsBefore = session.hintTileIDs
            #expect(session.tapTile(id: wrong.id) == .wrong)
            #expect(!session.isTileUsed(wrong.id), "a wrong tile stays in the tray")
            #expect(session.placedWord == placedBefore, "a wrong tile places nothing")
            #expect(session.nextLetter == next)
            #expect(session.hintTileIDs == hintsBefore, "a wrong tile changes no hint")
            break
        }

        #expect(checked == 1, "a spell round with a decoy letter exists")
    }

    @Test func spellHintsListEveryUnusedTileWithTheNextLetter() throws {
        let pack = try GeneratedPack.pack("de")
        let entries = entries(of: .spell, in: pack)
        var sawDuplicate = false

        for entry in entries {
            let payload = try spellPayload(entry.round)
            let session = SpellSession(round: entry.round)
            let duplicateTray = Set(payload.tray).count < payload.tray.count
            sawDuplicate = sawDuplicate || duplicateTray

            for letter in payload.letters {
                let expected = session.tiles
                    .filter { !session.isTileUsed($0.id) && $0.letter == letter }
                    .map(\.id)
                #expect(session.hintTileIDs == expected, "\(entry.round.id) hint for \(letter)")
                #expect(!expected.isEmpty, "\(entry.round.id) hint exists for \(letter)")

                let tile = try #require(session.tiles.first {
                    !session.isTileUsed($0.id) && $0.letter == letter
                })
                _ = session.tapTile(id: tile.id)
            }
        }

        #expect(sawDuplicate, "the German trays include duplicate letters")
    }

    // MARK: - GameSession recordMiss

    @Test func recordMissRaisesTheHintStageWithoutChangingThePhase() throws {
        let pack = try GeneratedPack.pack("en")
        let game = try game("memory", in: pack)
        let level = try level(1, of: "memory", in: pack)
        let session = GameSession(game: game, level: level, progress: Lumi.Progress())

        #expect(session.phase == .playing)
        #expect(session.misses == 0)

        session.recordMiss()
        #expect(session.misses == 1)
        #expect(session.phase == .playing, "a mismatch never blocks the board")
        #expect(session.hintStage == 0)

        session.recordMiss()
        #expect(session.misses == 2)
        #expect(session.hintStage == 1)

        session.recordMiss()
        session.recordMiss()
        #expect(session.hintStage == 2)

        session.answer(isCorrect: false)
        #expect(session.phase == .wrong)
        #expect(session.misses == 5)
        session.recordMiss()
        #expect(session.misses == 6)

        session.answer(isCorrect: true)
        #expect(session.phase == .correct)
        session.recordMiss()
        #expect(session.misses == 6, "a correct round ignores further misses")
    }

    // MARK: - Shell integration

    @Test func theShellExposesEachSpecialPayloadAndNeverChoice() throws {
        let pack = try GeneratedPack.pack("en")
        let cases: [(String, GameKind)] = [
            ("sort-color", .sort),
            ("memory", .memory),
            ("jigsaw", .jigsaw),
            ("spell-word", .spell)
        ]

        for (gameID, kind) in cases {
            let game = try game(gameID, in: pack)
            let level = try #require(game.levels.first)
            let shell = GameShellModel(
                game: game,
                level: level,
                progress: Lumi.Progress()
            )

            #expect(shell.currentRound?.payload.kind == kind)
            #expect(shell.choicePayload == nil)
            #expect(shell.sequencePayload == nil)
            #expect(shell.sortPayload != nil || kind != .sort)
            #expect(shell.memoryPayload != nil || kind != .memory)
            #expect(shell.jigsawPayload != nil || kind != .jigsaw)
            #expect(shell.spellPayload != nil || kind != .spell)
        }
    }

    @Test func answerSpecialUsesTheChoiceFeedbackAndVoice() throws {
        let (shell, recorder, _, _) = try makeShell(gameID: "sort-color")

        shell.answerSpecial(isCorrect: false)
        #expect(shell.phase == .wrong)
        #expect(shell.feedback == .wrong)
        #expect(recorder.feedback == [.wrong])
        #expect(recorder.voices == ["tryAgain"])
        #expect(shell.roundIndex == 0)
        #expect(shell.pips == [false, false, false])

        shell.answerSpecial(isCorrect: true)
        #expect(shell.phase == .correct)
        #expect(shell.feedback == .correct)
        #expect(recorder.feedback == [.wrong, .correct])
        #expect(recorder.voices == ["tryAgain", "correctTap"])
        #expect(shell.roundIndex == 0, "the shell never auto-advances")
        #expect(shell.pips == [true, false, false])
    }

    @Test func aCorrectPartialSpecialPlacementClearsTheWrongFeedback() throws {
        let (shell, _, _, _) = try makeShell(gameID: "sort-color")

        shell.answerSpecial(isCorrect: false)
        #expect(shell.feedback == .wrong)
        #expect(shell.phase == .wrong)

        shell.acknowledgePlacement()
        #expect(shell.feedback == nil)
        #expect(shell.phase == .wrong, "the round is still recoverable")
    }

    @Test func memoryMismatchRaisesHintsAndClearsTransientFeedback() throws {
        let (shell, recorder, _, _) = try makeShell(gameID: "memory")
        #expect(shell.hintStage == 0)

        shell.recordMismatch()
        #expect(shell.session.misses == 1)
        #expect(shell.phase == .playing, "recordMiss never changes the phase")
        #expect(shell.feedback == .wrong)
        #expect(recorder.feedback == [.wrong])
        #expect(recorder.voices == ["tryAgain"])

        shell.recordMismatch()
        #expect(shell.hintStage == 1, "two mismatches raise the written hint")

        shell.clearTransientFeedback()
        #expect(shell.feedback == nil)
        #expect(shell.phase == .playing)

        shell.recordMismatch()
        shell.recordMismatch()
        #expect(shell.hintStage == 2)

        shell.answerSpecial(isCorrect: true)
        #expect(shell.phase == .correct)
        shell.clearTransientFeedback()
        #expect(shell.feedback == .correct, "clear only applies while playing")
    }

    @Test func eachSpecialFirstLevelCompletesExactlyOnce() throws {
        let cases: [(gameID: String, rounds: Int)] = [
            ("sort-color", 3),
            ("memory", 1),
            ("jigsaw", 3),
            ("spell-word", 3)
        ]

        for (gameID, expectedRounds) in cases {
            let (shell, recorder, _, level) = try makeShell(gameID: gameID)
            #expect(level.rounds.count == expectedRounds)

            for _ in 0..<expectedRounds {
                try solveCurrentRound(shell)
                shell.answerSpecial(isCorrect: true)
                #expect(shell.phase == .correct)
                shell.advance()
            }

            #expect(shell.phase == .levelComplete, "\(gameID) completes")
            #expect(recorder.completedLevels == [1], "\(gameID) completes exactly once")
            #expect(recorder.feedback.filter { $0 == .win }.count == 1)

            shell.answerSpecial(isCorrect: true)
            shell.advance()
            #expect(recorder.completedLevels == [1], "\(gameID) extra answers are inert")
        }
    }

    @Test func replayingAOneRoundMemoryLevelResetsItsBoardHintsAndFeedback() throws {
        let (shell, _, _, _) = try makeShell(gameID: "memory")
        let round = try #require(shell.currentRound)
        let payload = try memoryPayload(round)

        let engine = MemorySession(round: round)
        #expect(solveMemory(engine) == .solved)
        #expect(engine.isSolved)

        shell.answerSpecial(isCorrect: true)
        shell.advance()
        #expect(shell.phase == .levelComplete)

        shell.replay()
        #expect(shell.phase == .playing)
        #expect(shell.feedback == nil)
        #expect(shell.roundIndex == 0)
        #expect(shell.pips == [false])
        #expect(shell.hintStage == 0)

        let fresh = MemorySession(round: round)
        #expect(!fresh.isSolved)
        #expect(fresh.hintCardIDs == pairs(in: payload).first?.map(\.id))
        for card in payload.cards {
            #expect(!fresh.isFaceUp(card.id), "\(card.id) resets face down")
            #expect(!fresh.isMatched(card.id))
        }
    }
}
