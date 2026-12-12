import Foundation
import Testing
import UIKit
@testable import Lumi

/// Whole-pack coverage for the native scene layer.
///
/// Task 12 pinned the Numbers and Letters layouts. This suite walks all four
/// shipped packs, proves every `SceneLayout` the content generator can emit is
/// implemented, and resolves every scene/payload art reference through
/// `ArtCatalog` (the 819 exported PDF imagesets).
@Suite struct SceneCoverageTests {
    private let catalog = ContentCatalog()

    // MARK: - Helpers

    private func allPacks() throws -> [(locale: String, pack: ContentPack)] {
        try ContentValidation.supportedLocales.map { locale in
            (locale, try catalog.pack(for: locale))
        }
    }

    private func payloadArtKeys(_ payload: RoundPayload) -> [String] {
        switch payload {
        case .choice(let payload):
            return payload.options.compactMap { $0.art?.key }
        case .sequence(let payload):
            return payload.items.compactMap { $0.art?.key }
        case .sort(let payload):
            return payload.items.compactMap { $0.art?.key }
                + payload.buckets.compactMap { $0.art?.key }
        case .memory(let payload):
            return payload.cards.compactMap { $0.art?.key }
        case .jigsaw(let payload):
            return payload.pieces.compactMap { $0.art?.key }
        case .spell:
            return []
        }
    }

    // MARK: - Layout coverage

    @Test func everySceneLayoutInAllFourPacksIsSupported() throws {
        var layouts = Set<SceneLayout>()
        var roundCount = 0

        for (_, pack) in try allPacks() {
            for game in pack.games {
                for level in game.levels {
                    for round in level.rounds {
                        layouts.insert(round.scene.layout)
                        roundCount += 1
                    }
                }
            }
        }

        #expect(roundCount > 0, "The full pack should contain rounds")
        #expect(
            layouts == Set(SceneLayout.allCases),
            "The shipped packs use \(layouts.count) layouts; expected all \(SceneLayout.allCases.count)"
        )
        #expect(
            layouts.subtracting(SceneView.supportedLayouts).isEmpty,
            "Every shipped layout must have a native renderer"
        )
        #expect(
            SceneView.supportedLayouts == Set(SceneLayout.allCases),
            "No unknown layout may remain after Task 13"
        )
    }

    // MARK: - Art coverage

    @Test func everySceneAndPayloadArtRefResolvesThroughTheCatalog() throws {
        var artKeys = Set<String>()
        var validated = 0
        var failures: [String] = []

        for (locale, pack) in try allPacks() {
            for game in pack.games {
                for level in game.levels {
                    for round in level.rounds {
                        do {
                            try SceneView.validate(round.scene, payload: round.payload)
                        } catch {
                            failures.append(
                                "\(locale) \(game.id) \(round.id): \(error.localizedDescription)"
                            )
                        }

                        if let assetKey = round.scene.assetKey {
                            artKeys.insert(assetKey)
                        }
                        for item in round.scene.items {
                            if let key = item.art?.key { artKeys.insert(key) }
                        }
                        artKeys.formUnion(payloadArtKeys(round.payload))
                        validated += 1
                    }
                }
            }
        }

        #expect(validated > 0, "The full pack should contain rounds")
        #expect(!artKeys.isEmpty, "The full pack should reference art")
        #expect(
            failures.isEmpty,
            "Scene validation failed: \(failures.prefix(10).joined(separator: " | "))"
        )

        let unresolved = artKeys.filter { ArtCatalog.image(for: $0) == nil }
        #expect(
            unresolved.isEmpty,
            "No bundled imageset for \(unresolved.sorted().prefix(10))"
        )
    }

    // MARK: - Empty images

    @Test func emptyImageScenesAreValidForTheOptionArtGames() throws {
        // feelings, healthy-choice and recycle-sort keep the question scene
        // empty: the pictures live on the choice options / sort buckets.
        let optionArtGames: Set<String> = ["feelings", "healthy-choice", "recycle-sort"]
        var checked = 0

        for (locale, pack) in try allPacks() {
            for game in pack.games where optionArtGames.contains(game.id) {
                for level in game.levels {
                    for round in level.rounds {
                        #expect(round.scene.layout == .image)
                        #expect(round.scene.assetKey == nil)
                        #expect(round.scene.items.isEmpty)
                        #expect(
                            !payloadArtKeys(round.payload).isEmpty,
                            "\(locale) \(game.id) \(round.id): the options carry the art"
                        )

                        try SceneView.validate(round.scene, payload: round.payload)
                        #expect(
                            SceneView(spec: round.scene, payload: round.payload).validationError == nil
                        )
                        checked += 1
                    }
                }
            }
        }

        #expect(checked > 0, "Expected the three option-art games in every pack")
    }

    // MARK: - Payload-backed scenes

    @Test func memoryAndJigsawScenesReadTheirPayloadsInEveryPack() throws {
        var memoryRounds = 0
        var jigsawRounds = 0
        var jigsawArtKeys = 0

        for (locale, pack) in try allPacks() {
            for game in pack.games {
                for level in game.levels {
                    for round in level.rounds {
                        switch round.payload {
                        case .memory(let payload):
                            #expect(round.scene.layout == .memoryGrid)
                            let model = SceneModel(spec: round.scene, payload: round.payload)
                            guard let memory = model.memory else {
                                Issue.record("\(locale) \(game.id) \(round.id): missing memory model")
                                continue
                            }
                            #expect(memory.cards.count == payload.cards.count)
                            #expect(memory.columns == payload.columns)
                            #expect(memory.cards.map(\.pairID) == payload.cards.map(\.pairID))
                            memoryRounds += 1

                        case .jigsaw(let payload):
                            #expect(round.scene.layout == .jigsaw)
                            let model = SceneModel(spec: round.scene, payload: round.payload)
                            guard let jigsaw = model.jigsaw else {
                                Issue.record("\(locale) \(game.id) \(round.id): missing jigsaw model")
                                continue
                            }
                            #expect(jigsaw.rows == payload.board.rows)
                            #expect(jigsaw.columns == payload.board.columns)
                            #expect(jigsaw.slotIDs == payload.board.slotIDs)
                            #expect(jigsaw.pieces.count == payload.pieces.count)
                            #expect(
                                Set(jigsaw.pieces.map(\.slotID)) == Set(payload.board.slotIDs)
                            )

                            for piece in payload.pieces {
                                guard let key = piece.art?.key else {
                                    Issue.record(
                                        "\(locale) \(game.id) \(round.id): piece \(piece.id) has no art"
                                    )
                                    continue
                                }
                                #expect(ArtCatalog.image(for: key) != nil)
                                jigsawArtKeys += 1
                            }
                            jigsawRounds += 1

                        default:
                            break
                        }

                        // Every memory/jigsaw round must also validate as a whole.
                        try SceneView.validate(round.scene, payload: round.payload)
                    }
                }
            }
        }

        #expect(memoryRounds > 0, "Expected memory rounds in the full packs")
        #expect(jigsawRounds > 0, "Expected jigsaw rounds in the full packs")
        #expect(jigsawArtKeys > 0, "Expected jigsaw fragment art")
    }
}
