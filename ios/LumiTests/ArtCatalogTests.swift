import Foundation
import Testing
import UIKit
@testable import Lumi

/// The generated `art-manifest.json` written by `scripts/ios/art-export.mjs`.
struct ArtManifest: Decodable {
    struct Asset: Decodable {
        let assetName: String
        let file: String
        let format: String?
        let source: String?
    }

    struct Counts: Decodable {
        let total: Int
        let jigsaw: Int
        let leaf: Int
    }

    let schemaVersion: Int
    let assetType: String
    let counts: Counts
    let assets: [String: Asset]
}

/// The art contract between the web exporter and the native app:
/// every key the generated content references has one imageset (PNG for the
/// realistic sticker masters, PDF for the legacy SVG fallbacks), every
/// imageset is referenced, and the manifest agrees with both.
///
/// The app icon and launch assets are Task 26 and deliberately excluded: they
/// live outside `Assets.xcassets/Art`.
@Suite struct ArtCatalogTests {
    private static let locales = ContentValidation.supportedLocales

    // MARK: - Key collection

    private func keys(in pack: ContentPack) -> Set<String> {
        var keys = Set<String>()
        for game in pack.games {
            for level in game.levels {
                for round in level.rounds {
                    keys.formUnion(artKeys(in: round.scene))
                    keys.formUnion(artKeys(in: round.payload))
                }
            }
        }
        return keys
    }

    private func artKeys(in scene: SceneSpec) -> Set<String> {
        var keys = Set<String>()
        if let assetKey = scene.assetKey { keys.insert(assetKey) }
        for item in scene.items {
            if let key = item.art?.key { keys.insert(key) }
        }
        return keys
    }

    private func artKeys(in payload: RoundPayload) -> Set<String> {
        switch payload {
        case .choice(let choice):
            return Set(choice.options.compactMap(\.art?.key))
        case .sequence(let sequence):
            return Set(sequence.items.compactMap(\.art?.key))
        case .sort(let sort):
            return Set(sort.items.compactMap(\.art?.key))
                .union(sort.buckets.compactMap(\.art?.key))
        case .memory(let memory):
            return Set(memory.cards.compactMap(\.art?.key))
        case .jigsaw(let jigsaw):
            return Set(jigsaw.pieces.compactMap(\.art?.key))
        case .spell:
            return []
        }
    }

    private func packs() throws -> [String: ContentPack] {
        let catalog = ContentCatalog()
        var packs: [String: ContentPack] = [:]
        for locale in Self.locales {
            packs[locale] = try catalog.pack(for: locale)
        }
        return packs
    }

    private func contentKeys() throws -> Set<String> {
        var allKeys = Set<String>()
        for pack in try packs().values {
            allKeys.formUnion(keys(in: pack))
        }
        return allKeys
    }

    // MARK: - Source imagesets

    /// Reads the source asset catalog next to this test file. The compiled
    /// `Assets.car` cannot be enumerated, so the source folder is the truthful
    /// list of exported imagesets.
    private func exportedImagesetNames() throws -> [String] {
        let testFile = URL(fileURLWithPath: #filePath)
        let iosRoot = testFile.deletingLastPathComponent().deletingLastPathComponent()
        let artDirectory = iosRoot
            .appendingPathComponent("Lumi")
            .appendingPathComponent("Resources")
            .appendingPathComponent("Assets.xcassets")
            .appendingPathComponent("Art")

        guard FileManager.default.fileExists(atPath: artDirectory.path) else {
            throw ContentError.packNotFound(locale: "art", subdirectory: artDirectory.path)
        }

        return try FileManager.default
            .contentsOfDirectory(atPath: artDirectory.path)
            .filter { $0.hasSuffix(".imageset") }
            .map { String($0.dropLast(".imageset".count)) }
    }

    private func manifest() throws -> ArtManifest {
        guard
            let url = Bundle.main.url(
                forResource: "art-manifest",
                withExtension: "json",
                subdirectory: "Content"
            )
        else {
            throw ContentError.packNotFound(locale: "art-manifest", subdirectory: "Content")
        }
        return try JSONDecoder().decode(ArtManifest.self, from: Data(contentsOf: url))
    }

    // MARK: - Tests

    @Test func everyLocaleReferencesTheSameArtKeys() throws {
        let packs = try packs()
        let perLocale = packs.mapValues { keys(in: $0) }
        let reference = try #require(perLocale[Self.locales[0]])
        #expect(!reference.isEmpty)
        for locale in Self.locales.dropFirst() {
            let localeKeys = try #require(perLocale[locale])
            #expect(localeKeys == reference, "Locale \(locale) art keys drifted")
        }
    }

    @Test func everyContentArtKeyResolvesToAnImageset() throws {
        let keys = try contentKeys()
        #expect(!keys.isEmpty)

        let missing = keys.sorted().filter { ArtCatalog.image(for: $0) == nil }
        #expect(missing.isEmpty, "Missing art imagesets: \(missing.prefix(20).joined(separator: ", "))")
    }

    @Test func noUnreferencedArtImagesetsAndNoDuplicateKeys() throws {
        let keys = try contentKeys()
        let expectedNames = Set(keys.map(ArtCatalog.assetName(for:)))
        let actualNames = try exportedImagesetNames()

        #expect(Set(actualNames) == expectedNames, "The Art group and the content pack disagree")
        #expect(actualNames.count == Set(actualNames).count, "Duplicate asset names in the Art group")

        let manifest = try manifest()
        let manifestKeys = Set(manifest.assets.keys)
        #expect(manifestKeys == keys, "art-manifest.json does not match the content pack")
        #expect(manifest.assets.count == manifestKeys.count, "Duplicate keys in art-manifest.json")
        #expect(manifest.counts.total == keys.count)
        #expect(manifest.counts.total == manifest.assets.count)

        for (key, asset) in manifest.assets {
            #expect(asset.assetName == ArtCatalog.assetName(for: key))
            #expect(asset.file.hasPrefix("Art/\(asset.assetName).imageset/"))
            #expect(asset.file.hasSuffix(".png") || asset.file.hasSuffix(".pdf"))
            if let format = asset.format {
                #expect(asset.file.hasSuffix(".\(format)"))
                #expect(["png", "pdf"].contains(format))
            }
        }
    }

    @Test func fullPackHas379JigsawFragmentsAnd434LeafSceneKeys() throws {
        let keys = try contentKeys()
        let jigsaw = keys.filter { $0.hasPrefix("jigsaw.") }
        #expect(jigsaw.count == 379)
        #expect(keys.count == 813, "Full 98-game pack: 379 jigsaw + 434 leaf/scene keys")
    }

    @Test func manifestCountsMatchTheFullPack() throws {
        let keys = try contentKeys()
        let manifest = try manifest()
        let jigsaw = keys.filter { $0.hasPrefix("jigsaw.") }.count

        #expect(manifest.schemaVersion == 2)
        #expect(manifest.assetType == "mixed")
        #expect(manifest.counts.jigsaw == jigsaw)
        #expect(manifest.counts.leaf == keys.count - jigsaw)
    }
}
