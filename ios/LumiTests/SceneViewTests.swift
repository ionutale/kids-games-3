import Foundation
import SwiftUI
import Testing
import UIKit
@testable import Lumi

/// The scene rendering contract for Numbers and Letters.
///
/// SwiftUI views are hard to introspect without a dependency, so the tests pin
/// the pure `SceneModel` each layout renders from (node counts and labels) and
/// validate the specs through `SceneView.validate`. The empty-scene tests also
/// host the view once to prove `SceneView` can render the zero-item shapes the
/// 7A/6B content relies on.
@Suite struct SceneViewTests {
    // MARK: - Helpers

    private func scene(
        _ layout: SceneLayout,
        items: [SceneItem] = [],
        assetKey: String? = nil
    ) -> SceneSpec {
        SceneSpec(layout: layout, assetKey: assetKey, items: items, background: nil)
    }

    private func art(
        _ id: String,
        _ key: String,
        x: Double? = nil,
        y: Double? = nil,
        scale: Double? = nil,
        label: String? = nil
    ) -> SceneItem {
        SceneItem(id: id, art: ArtRef(key: key), label: label, x: x, y: y, scale: scale)
    }

    private func text(
        _ id: String,
        _ label: String,
        x: Double? = nil,
        y: Double? = nil,
        scale: Double? = nil
    ) -> SceneItem {
        SceneItem(id: id, art: nil, label: label, x: x, y: y, scale: scale)
    }

    // MARK: - Fruit and shapes

    @Test func fruitGroupExposesOneArtNodePerItem() throws {
        let scene = scene(
            .fruitGroup,
            items: (1...5).map { index in
                art(
                    "fruit-\(index)",
                    "fruit.apple",
                    x: Double(index) / 6,
                    y: 0.55,
                    scale: 1
                )
            }
        )
        let model = SceneModel(spec: scene)

        #expect(model.layout == .fruitGroup)
        #expect(model.nodes.count == 5)
        #expect(model.artNodes.count == 5)
        #expect(model.textNodes.isEmpty)
        #expect(model.artNodes.allSatisfy { $0.artKey == "fruit.apple" })
        #expect(model.artNodes.compactMap(\.x).count == 5)

        try SceneView.validate(scene)
        #expect(SceneView(spec: scene).validationError == nil)
    }

    @Test func fruitGroupKeepsALettersWordAsAccessibilityOnly() throws {
        let scene = scene(
            .fruitGroup,
            items: [art("fruit", "fruit.apple", x: 0.5, y: 0.5, scale: 1, label: "Apple")]
        )
        let model = SceneModel(spec: scene)

        #expect(model.artNodes.count == 1)
        #expect(model.textNodes.isEmpty, "The fruit picture must not print its word")
        #expect(model.artNodes.first?.accessibilityLabel == "Apple")

        try SceneView.validate(scene)
    }

    @Test func densePileFramesRespectTheirSpacing() {
        // `subtract-9-1` puts eleven start peaches 0.034 apart (12.2 pt at a
        // 360 pt canvas). The span is under 40% of the width, so this is the
        // non-linear pile branch, not a counting row.
        let scene = scene(
            .fruitGroup,
            items: (1...11).map { index in
                art(
                    "start-\(index)",
                    "fruit.peach",
                    x: 0.15 + Double(index - 1) * 0.034,
                    y: 0.45,
                    scale: 1
                )
            }
        )
        let placements = SceneGeometry.artPlacements(
            nodes: SceneModel(spec: scene).nodes,
            in: CGSize(width: 360, height: 260)
        )

        #expect(placements.count == 11)
        #expect(worstCentreDistanceToSizeRatio(placements) <= 0.91)
    }

    private func worstCentreDistanceToSizeRatio(
        _ placements: [SceneGeometry.Placement]
    ) -> CGFloat {
        var worst: CGFloat = 0

        for (index, placement) in placements.enumerated() {
            var nearest = CGFloat.greatestFiniteMagnitude
            for (otherIndex, other) in placements.enumerated() where otherIndex != index {
                let dx = other.point.x - placement.point.x
                let dy = other.point.y - placement.point.y
                nearest = min(nearest, (dx * dx + dy * dy).squareRoot())
            }
            if nearest.isFinite, nearest > 0 {
                worst = max(worst, placement.size / nearest)
            }
        }

        return worst
    }

    @Test func shapeGroupRendersItsArtAndToleratesZeroItems() throws {
        let sides = scene(
            .shapeGroup,
            items: [art("shape", "sides.square", x: 0.5, y: 0.42, scale: 1.3)]
        )
        #expect(SceneModel(spec: sides).artNodes.count == 1)
        try SceneView.validate(sides)

        let empty = scene(.shapeGroup)
        #expect(SceneModel(spec: empty).nodes.isEmpty)
        try SceneView.validate(empty)
        #expect(SceneView(spec: empty).validationError == nil)
    }

    // MARK: - Numbers and money

    @Test func numberRowAndNumberCardExposeTheirDigits() throws {
        let row = scene(
            .numberRow,
            items: [
                text("slot-1", "1", x: 0.1667, y: 0.5),
                text("slot-2", "?", x: 0.5, y: 0.5),
                text("slot-3", "3", x: 0.8333, y: 0.5)
            ]
        )
        #expect(SceneModel(spec: row).texts == ["1", "?", "3"])
        try SceneView.validate(row)

        let card = scene(
            .numberCard,
            items: [
                text("left", "5", x: 0.3, y: 0.5),
                text("right", "2", x: 0.7, y: 0.5)
            ]
        )
        #expect(SceneModel(spec: card).texts == ["5", "2"])
        try SceneView.validate(card)
    }

    @Test func coinAndPlaceValueExposeTheirItems() throws {
        let coinArt = scene(
            .coin,
            items: [art("coin", "coin.1", x: 0.5, y: 0.45, scale: 1.4)]
        )
        #expect(SceneModel(spec: coinArt).artNodes.count == 1)
        try SceneView.validate(coinArt)

        let coinValue = scene(.coin, items: [text("value", "1", x: 0.5, y: 0.45)])
        #expect(SceneModel(spec: coinValue).texts == ["1"])
        try SceneView.validate(coinValue)

        let placeValue = scene(
            .placeValue,
            items: [
                text("tens-1", "10", x: 0.2, y: 0.35),
                text("ones-1", "1", x: 0.56, y: 0.35),
                text("ones-2", "1", x: 0.63, y: 0.35),
                text("ones-3", "1", x: 0.7, y: 0.35)
            ]
        )
        #expect(SceneModel(spec: placeValue).texts == ["10", "1", "1", "1"])
        try SceneView.validate(placeValue)
    }

    // MARK: - Words and letters

    @Test func wordLetterAndPartsScenesExposeTheirLabels() throws {
        let word = scene(.word, items: [text("word", "Grapes", x: 0.5, y: 0.4, scale: 1)])
        #expect(SceneModel(spec: word).texts == ["Grapes"])
        try SceneView.validate(word)

        let card = scene(.letterCard, items: [text("shown", "A", x: 0.5, y: 0.5, scale: 1)])
        #expect(SceneModel(spec: card).texts == ["A"])
        try SceneView.validate(card)

        let row = scene(
            .letterRow,
            items: [
                text("letter-1", "D", x: 0.1667, y: 0.5),
                text("letter-2", "E", x: 0.5, y: 0.5),
                text("blank", "?", x: 0.8333, y: 0.5)
            ]
        )
        #expect(SceneModel(spec: row).texts == ["D", "E", "?"])
        try SceneView.validate(row)

        let parts = scene(
            .wordParts,
            items: [
                text("picture", "🪟", x: 0.5, y: 0.25, scale: 1.3),
                text("word", "window", x: 0.5, y: 0.45, scale: 1),
                text("chunk-1", "win", x: 0.25, y: 0.7, scale: 1),
                text("chunk-2", "dow", x: 0.75, y: 0.7, scale: 1)
            ]
        )
        #expect(SceneModel(spec: parts).texts == ["🪟", "window", "win", "dow"])
        try SceneView.validate(parts)

        let pair = scene(
            .wordPair,
            items: [
                text("prompt", "hat", x: 0.3, y: 0.5, scale: 1),
                text("blank", "?", x: 0.7, y: 0.5, scale: 1)
            ]
        )
        #expect(SceneModel(spec: pair).texts == ["hat", "?"])
        try SceneView.validate(pair)

        let labelled = scene(.wordOrPicture, items: [text("prompt", "dog", x: 0.5, y: 0.45, scale: 1.2)])
        #expect(SceneModel(spec: labelled).texts == ["dog"])
        try SceneView.validate(labelled)

        let pictured = scene(.wordOrPicture, items: [art("prompt", "kind.dog", x: 0.5, y: 0.45, scale: 1.2)])
        #expect(SceneModel(spec: pictured).artNodes.count == 1)
        #expect(SceneModel(spec: pictured).textNodes.isEmpty)
        try SceneView.validate(pictured)
    }

    // MARK: - Empty rows

    @Test @MainActor func emptyItemRowAndShapeGroupRender() throws {
        let itemRow = scene(.itemRow)
        let shapeGroup = scene(.shapeGroup)

        for spec in [itemRow, shapeGroup] {
            let model = SceneModel(spec: spec)
            #expect(model.nodes.isEmpty)
            try SceneView.validate(spec)
            #expect(SceneView(spec: spec).validationError == nil)

            let host = UIHostingController(
                rootView: SceneView(spec: spec).frame(width: 320, height: 240)
            )
            host.view.frame = CGRect(x: 0, y: 0, width: 320, height: 240)
            host.view.layoutIfNeeded()
            #expect(host.view.bounds.size == CGSize(width: 320, height: 240))
        }
    }

    // MARK: - Images

    @Test func imageSceneResolvesItsAssetKeyThroughTheCatalog() throws {
        let scene = scene(
            .image,
            items: [text("picture", "moon", x: 0.5, y: 0.5, scale: 1)],
            assetKey: "scene.first-sound.moon"
        )
        let model = SceneModel(spec: scene)

        #expect(model.layout == .image)
        #expect(model.imageKey == "scene.first-sound.moon")
        #expect(model.imageLabel == "moon")
        #expect(model.nodes.isEmpty, "The whole-scene asset replaces item nodes")
        #expect(ArtCatalog.assetName(for: "scene.first-sound.moon") == "art_scene_first_sound_moon")
        #expect(ArtCatalog.image(for: "scene.first-sound.moon") != nil)

        try SceneView.validate(scene)
    }

    @Test func emptyImageSceneIsValidBecauseTheOptionsCarryTheArt() {
        // feelings, healthy-choice and recycle-sort ship an empty `image`
        // scene: the choice/sort options are the picture.
        let empty = scene(.image)

        try? SceneView.validate(empty)
        #expect(SceneView(spec: empty).validationError == nil)

        let broken = scene(.image, items: [text("picture", "moon", x: 0.5, y: 0.5)])
        #expect(throws: SceneViewError.self) {
            try SceneView.validate(broken)
        }
        #expect(SceneView(spec: broken).validationError == .missingAssetKey(.image))
    }

    // MARK: - Full pack

    @Test func everyNumbersAndLettersSceneInTheFullPackValidates() throws {
        let catalog = ContentCatalog()
        var validated = 0

        for locale in ContentValidation.supportedLocales {
            let pack = try catalog.pack(for: locale)
            for game in pack.games where game.area == .numbers || game.area == .letters {
                for level in game.levels {
                    for round in level.rounds {
                        do {
                            try SceneView.validate(round.scene)
                        } catch {
                            Issue.record(
                                "\(locale) \(game.id) level \(level.level) round \(round.id): \(error)"
                            )
                        }
                        validated += 1
                    }
                }
            }
        }

        #expect(validated > 0, "The full pack should contain Numbers and Letters rounds")
    }

    // MARK: - Logic layouts

    @Test func patternSceneKeepsItsArtAndItsBlank() throws {
        let scene = scene(
            .pattern,
            items: [
                art("color-1", "shape.red.circle", x: 0.1, y: 0.42),
                art("color-2", "shape.yellow.circle", x: 0.3, y: 0.42),
                art("color-3", "shape.red.circle", x: 0.5, y: 0.42),
                art("color-4", "shape.yellow.circle", x: 0.7, y: 0.42),
                text("blank", "?", x: 0.9, y: 0.42)
            ]
        )
        let model = SceneModel(spec: scene)

        #expect(model.artNodes.count == 4)
        #expect(model.texts == ["?"])
        try SceneView.validate(scene)
        #expect(SceneView(spec: scene).validationError == nil)
    }

    @Test func itemColumnAndPathScenesValidateTheirArt() throws {
        let column = scene(
            .itemColumn,
            items: [
                art("fruit-1", "fruit.apple", x: 0.5, y: 0.22, scale: 1.2),
                art("fruit-2", "fruit.banana", x: 0.5, y: 0.5, scale: 1.2),
                art("fruit-3", "fruit.pear", x: 0.5, y: 0.78, scale: 1.2)
            ]
        )
        #expect(SceneModel(spec: column).artNodes.count == 3)
        try SceneView.validate(column)
        #expect(SceneView(spec: column).validationError == nil)

        let path = scene(
            .path,
            items: [art("fork", "path.straight-left", x: 0.5, y: 0.5, scale: 1.2)]
        )
        #expect(SceneModel(spec: path).artNodes.first?.artKey == "path.straight-left")
        try SceneView.validate(path)
        #expect(SceneView(spec: path).validationError == nil)
    }

    @Test func memorySceneReadsItsCardsAndNeedsThePayload() throws {
        let scene = scene(.memoryGrid)
        let payload = RoundPayload.memory(
            MemoryPayload(
                cards: [
                    MemoryCard(
                        id: "card-1",
                        pairID: "fruit:apple",
                        label: "Apple",
                        art: ArtRef(key: "fruit.apple")
                    ),
                    MemoryCard(
                        id: "card-2",
                        pairID: "fruit:pear",
                        label: "Pear",
                        art: ArtRef(key: "fruit.pear")
                    ),
                    MemoryCard(
                        id: "card-3",
                        pairID: "fruit:apple",
                        label: "Apple",
                        art: ArtRef(key: "fruit.apple")
                    ),
                    MemoryCard(
                        id: "card-4",
                        pairID: "fruit:pear",
                        label: "Pear",
                        art: ArtRef(key: "fruit.pear")
                    )
                ],
                columns: 2,
                pairs: 2
            )
        )

        let model = SceneModel(spec: scene, payload: payload)
        #expect(model.layout == .memoryGrid)
        #expect(model.memory?.columns == 2)
        #expect(model.memory?.rows == 2)
        #expect(model.memory?.cards.map(\.id) == ["card-1", "card-2", "card-3", "card-4"])
        #expect(model.memory?.cards.map(\.pairID) == ["fruit:apple", "fruit:pear", "fruit:apple", "fruit:pear"])
        #expect(model.nodes.isEmpty, "A memory board is drawn from its payload, not scene items")

        try SceneView.validate(scene, payload: payload)
        #expect(SceneView(spec: scene, payload: payload).validationError == nil)

        // The scene alone cannot render a board; the shell must hand over the payload.
        #expect(SceneView(spec: scene).validationError == .missingPayload(.memoryGrid))
    }

    @Test func jigsawSceneReadsItsBoardAndPieces() throws {
        let slotIDs = ["0-0", "0-1", "1-0", "1-1"]
        let payload = RoundPayload.jigsaw(
            JigsawPayload(
                pieces: [
                    JigsawPiece(id: "0-0", slotID: "0-0", art: ArtRef(key: "jigsaw.sun.2x2.0-0")),
                    JigsawPiece(id: "0-1", slotID: "0-1", art: ArtRef(key: "jigsaw.sun.2x2.0-1")),
                    JigsawPiece(id: "1-0", slotID: "1-0", art: ArtRef(key: "jigsaw.sun.2x2.1-0")),
                    JigsawPiece(id: "1-1", slotID: "1-1", art: ArtRef(key: "jigsaw.sun.2x2.1-1"))
                ],
                board: JigsawBoard(columns: 2, rows: 2, slotIDs: slotIDs)
            )
        )
        let scene = scene(.jigsaw)
        let model = SceneModel(spec: scene, payload: payload)

        #expect(model.jigsaw?.rows == 2)
        #expect(model.jigsaw?.columns == 2)
        #expect(model.jigsaw?.slotIDs == slotIDs)
        #expect(model.jigsaw?.pieces.count == 4)
        #expect(model.jigsaw?.piece(forSlot: "1-0")?.artKey == "jigsaw.sun.2x2.1-0")
        #expect(model.nodes.isEmpty, "A jigsaw board is drawn from its payload, not scene items")

        try SceneView.validate(scene, payload: payload)
        #expect(SceneView(spec: scene, payload: payload).validationError == nil)
        #expect(SceneView(spec: scene).validationError == .missingPayload(.jigsaw))
    }

    @Test func nonSquareJigsawBoardKeepsTheFragmentAspect() throws {
        // The exporter draws every scene in a 480 × 480 square and crops one
        // proportional fragment per cell. A 2-row × 3-column board therefore
        // has 160 × 240 portrait fragments; square cells would crop them.
        let canvas = CGSize(width: 360, height: 280)
        let geometry = try #require(
            JigsawBoardGeometry(columns: 3, rows: 2, in: canvas)
        )

        #expect(abs(geometry.boardSide - 280 * 0.94) < 0.001)
        #expect(abs(geometry.cellWidth - geometry.boardSide / 3) < 0.001)
        #expect(abs(geometry.cellHeight - geometry.boardSide / 2) < 0.001)
        #expect(
            abs(geometry.cellWidth / geometry.cellHeight - 2.0 / 3.0) < 0.001,
            "The 480/3 × 480/2 fragment is portrait; width / height must be rows / columns"
        )
        #expect(
            geometry.cellWidth < geometry.cellHeight,
            "A 2×3 board must not use square cells"
        )

        let bottomRight = geometry.frame(row: 1, column: 2)
        #expect(abs(bottomRight.maxX - geometry.boardFrame.maxX) < 0.001)
        #expect(abs(bottomRight.maxY - geometry.boardFrame.maxY) < 0.001)
        #expect(
            abs(bottomRight.width / bottomRight.height - 2.0 / 3.0) < 0.001
        )

        let square = try #require(
            JigsawBoardGeometry(columns: 4, rows: 4, in: canvas)
        )
        #expect(abs(square.cellWidth - square.cellHeight) < 0.001)
    }

    // MARK: - World and daily layouts

    @Test func clockSceneReadsHourAndMinuteAndKeepsThePartAsACue() throws {
        let scene = scene(
            .clock,
            items: [
                text("hour", "8"),
                text("minute", "0"),
                text("part", "morning")
            ]
        )
        let model = SceneModel(spec: scene)

        #expect(model.clock?.hour == 8)
        #expect(model.clock?.minute == 0)
        #expect(model.clock?.part == "morning", "The part stays available as a sky cue")
        #expect(model.clock?.hourAngle == 240)

        let spoken = model.clock?.accessibilityLabel ?? ""
        #expect(spoken.contains("8"))
        #expect(
            !spoken.lowercased().contains("morning"),
            "The machine day-part label must never be spoken or printed"
        )

        try SceneView.validate(scene)
        #expect(SceneView(spec: scene).validationError == nil)
    }

    @Test func clockSceneRejectsAMissingOrInvalidTime() {
        let missingHour = scene(
            .clock,
            items: [text("minute", "0"), text("part", "morning")]
        )
        #expect(throws: SceneViewError.self) {
            try SceneView.validate(missingHour)
        }
        guard case .invalidSceneItem(.clock, _)? = SceneView(spec: missingHour).validationError else {
            Issue.record("Expected the clock scene to fail loudly")
            return
        }

        let invalidPart = scene(
            .clock,
            items: [text("hour", "8"), text("minute", "0"), text("part", "afternoon")]
        )
        #expect(throws: SceneViewError.self) {
            try SceneView.validate(invalidPart)
        }
    }

    @Test func scaleSceneStaysAtRestAndExposesTheHeavierCue() throws {
        let scene = scene(.scale, items: [text("heavier", "left")])
        let model = SceneModel(spec: scene)

        #expect(model.scale?.heavier == .left)
        try SceneView.validate(scene)
        #expect(SceneView(spec: scene).validationError == nil)
        #expect(
            SceneView(spec: scene, scaleTip: .left).validationError == nil,
            "The shell can tip the beam after feedback or the stage-2 hint"
        )
    }

    @Test func scaleSceneRejectsAnUnknownCue() {
        let scene = scene(.scale, items: [text("heavier", "up")])

        #expect(throws: SceneViewError.self) {
            try SceneView.validate(scene)
        }
        guard case .invalidSceneItem(.scale, _)? = SceneView(spec: scene).validationError else {
            Issue.record("Expected the scale scene to fail loudly")
            return
        }
    }

    // MARK: - All layouts

    @Test func everySceneLayoutHasANativeRenderer() {
        #expect(SceneView.supportedLayouts == Set(SceneLayout.allCases))
        #expect(SceneView.supportedLayouts.count == 21)
    }

    @Test @MainActor func newLayoutsRenderAtPhoneSize() throws {
        let memoryPayload = RoundPayload.memory(
            MemoryPayload(
                cards: [
                    MemoryCard(id: "card-1", pairID: "a", label: "Apple", art: ArtRef(key: "fruit.apple")),
                    MemoryCard(id: "card-2", pairID: "a", label: "Apple", art: ArtRef(key: "fruit.apple"))
                ],
                columns: 2,
                pairs: 1
            )
        )
        let jigsawPayload = RoundPayload.jigsaw(
            JigsawPayload(
                pieces: [
                    JigsawPiece(id: "0-0", slotID: "0-0", art: ArtRef(key: "jigsaw.sun.2x2.0-0")),
                    JigsawPiece(id: "0-1", slotID: "0-1", art: ArtRef(key: "jigsaw.sun.2x2.0-1")),
                    JigsawPiece(id: "1-0", slotID: "1-0", art: ArtRef(key: "jigsaw.sun.2x2.1-0")),
                    JigsawPiece(id: "1-1", slotID: "1-1", art: ArtRef(key: "jigsaw.sun.2x2.1-1"))
                ],
                board: JigsawBoard(columns: 2, rows: 2, slotIDs: ["0-0", "0-1", "1-0", "1-1"])
            )
        )

        let scenes: [(SceneSpec, RoundPayload?, ScaleTip, Set<String>)] = [
            (
                scene(.pattern, items: [
                    art("color-1", "shape.red.circle", x: 0.1, y: 0.42),
                    text("blank", "?", x: 0.3, y: 0.42)
                ]),
                nil,
                .rest,
                []
            ),
            (scene(.memoryGrid), memoryPayload, .rest, ["card-1"]),
            (scene(.jigsaw), jigsawPayload, .rest, []),
            (
                scene(.itemColumn, items: [
                    art("fruit-1", "fruit.apple", x: 0.5, y: 0.25),
                    art("fruit-2", "fruit.pear", x: 0.5, y: 0.75)
                ]),
                nil,
                .rest,
                []
            ),
            (scene(.path, items: [art("fork", "path.straight-left", x: 0.5, y: 0.5)]), nil, .rest, []),
            (
                scene(.clock, items: [
                    text("hour", "8"), text("minute", "0"), text("part", "morning")
                ]),
                nil,
                .rest,
                []
            ),
            (scene(.scale, items: [text("heavier", "right")]), nil, .right, [])
        ]

        for (spec, payload, tip, flipped) in scenes {
            let view = SceneView(
                spec: spec,
                payload: payload,
                flippedMemoryCardIDs: flipped,
                scaleTip: tip
            )
            #expect(view.validationError == nil)

            let host = UIHostingController(
                rootView: view.frame(width: 320, height: 240)
            )
            host.view.frame = CGRect(x: 0, y: 0, width: 320, height: 240)
            host.view.layoutIfNeeded()
            #expect(host.view.bounds.size == CGSize(width: 320, height: 240))
        }
    }

    // MARK: - Options

    @Test func pictureOnlyOptionHidesTheWordButKeepsAccessibility() {
        let option = ChoiceOption(
            id: "red-circle",
            label: nil,
            art: ArtRef(key: "shape.red.circle"),
            accessibilityLabel: "red circle"
        )
        let content = OptionArtContent(option: option)

        #expect(content.artKey == "shape.red.circle")
        #expect(content.visibleLabel == nil, "A picture-only option must not print a word")
        #expect(content.accessibilityLabel == "red circle")

        _ = OptionArtView(option: option)
    }

    @Test func labelledOptionShowsItsLabelAndUsesItForAccessibility() {
        let option = ChoiceOption(id: "five", label: "5", art: nil, accessibilityLabel: nil)
        let content = OptionArtContent(option: option)

        #expect(content.artKey == nil)
        #expect(content.visibleLabel == "5")
        #expect(content.accessibilityLabel == "5")

        _ = OptionArtView(option: option)
    }

    @Test func optionKeepsAnExplicitAccessibilityLabel() {
        let option = ChoiceOption(
            id: "letter-a",
            label: "A",
            art: nil,
            accessibilityLabel: "the letter A"
        )

        #expect(OptionArtContent(option: option).accessibilityLabel == "the letter A")
    }

    @Test func optionAccessibilityFallsBackToTheArtName() {
        let option = ChoiceOption(id: "apple", label: nil, art: ArtRef(key: "fruit.apple"), accessibilityLabel: nil)
        let content = OptionArtContent(option: option)

        #expect(content.visibleLabel == nil)
        #expect(!content.accessibilityLabel.isEmpty)
        #expect(content.accessibilityLabel == "apple")
    }
}
