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

    @Test func imageSceneWithoutAKeyFailsValidation() {
        let scene = scene(.image)

        #expect(throws: SceneViewError.self) {
            try SceneView.validate(scene)
        }
        #expect(SceneView(spec: scene).validationError == .missingAssetKey(.image))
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

    // MARK: - Unsupported layouts

    @Test func unimplementedLayoutFailsValidationWithoutCrashing() {
        let clock = scene(.clock, items: [text("time", "12", x: 0.5, y: 0.5)])

        do {
            try SceneView.validate(clock)
            Issue.record("Expected the clock layout to fail validation in Task 12")
        } catch let error as SceneViewError {
            #expect(error == .unsupportedLayout(.clock))
        } catch {
            Issue.record("Expected SceneViewError, got \(error)")
        }

        let view = SceneView(spec: clock)
        #expect(view.validationError == .unsupportedLayout(.clock))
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
