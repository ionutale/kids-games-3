import Foundation
import Testing
@testable import Lumi

@Suite struct ContentParityTests {
    @Test func allFourPacksShareIdsAreasKindsAndFlags() throws {
        let packs = try GeneratedPack.locales.map { locale in
            (locale, try GeneratedPack.pack(locale))
        }
        #expect(packs.count == 4)
        let first = try #require(packs.first)
        let reference = first.1
        #expect(reference.games.count == 98, "reference game count")

        for (locale, pack) in packs {
            #expect(pack.locale == locale, "\(locale) declares its own locale")
            #expect(pack.games.count == 98, "\(locale) game count")
            #expect(pack.games.map(\.id) == reference.games.map(\.id), "\(locale) game order")
            #expect(pack.games.map(\.area) == reference.games.map(\.area), "\(locale) areas")
            #expect(pack.games.map(\.kind) == reference.games.map(\.kind), "\(locale) kinds")
            #expect(pack.games.map(\.isFree) == reference.games.map(\.isFree), "\(locale) free flags")
            #expect(levelNumbers(pack) == levelNumbers(reference), "\(locale) level numbers")
            #expect(roundCounts(pack) == roundCounts(reference), "\(locale) round counts")
            #expect(payloadKinds(pack) == payloadKinds(reference), "\(locale) payload kinds")
        }
    }

    @Test func allFourPacksCarryTheSameFifteenFreeGames() throws {
        let packs = try GeneratedPack.locales.map { try GeneratedPack.pack($0) }
        let reference = try #require(packs.first)
        let expectedFree = Set(reference.games.filter(\.isFree).map(\.id))
        #expect(expectedFree.count == 15)

        for pack in packs {
            #expect(Set(pack.games.filter(\.isFree).map(\.id)) == expectedFree, "\(pack.locale) free set")
        }
    }

    @Test func allFourPacksCarry2869RoundsAndTheWebCounts() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            let total = pack.games.reduce(0) { sum, game in
                sum + game.levels.reduce(0) { levelSum, level in
                    levelSum + level.rounds.count
                }
            }
            #expect(total == 2_869, "\(locale) total rounds")
        }
    }

    @Test func catalogValidatesAllFourLocalesTogether() throws {
        let packs = try Dictionary(
            uniqueKeysWithValues: GeneratedPack.locales.map { locale in
                (locale, try GeneratedPack.pack(locale))
            }
        )

        try ContentValidation.validateLocales(packs)
    }

    @Test func redesignedHelperAndHelpCopyIsLocalizedInEveryPack() throws {
        let packs = try GeneratedPack.locales.map { locale in
            (locale, try GeneratedPack.pack(locale))
        }
        let reference = try #require(packs.first?.1)
        let referenceHelper = reference.games.filter { $0.helper != nil }.map(\.id)
        let referenceHelp = reference.games.filter { $0.help != nil }.map(\.id)
        #expect(referenceHelper.count == 82, "82 games carry the redesigned helper pill")
        #expect(referenceHelp.count == 91, "91 games carry the redesigned stage-1 help")

        var newOldHelpers = Set<String>()
        for (locale, pack) in packs {
            #expect(pack.games.filter { $0.helper != nil }.map(\.id) == referenceHelper, "\(locale) helper coverage")
            #expect(pack.games.filter { $0.help != nil }.map(\.id) == referenceHelp, "\(locale) help coverage")
            for game in pack.games {
                if let helper = game.helper {
                    #expect(!helper.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, "\(locale) \(game.id) helper")
                }
                if let help = game.help {
                    #expect(!help.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, "\(locale) \(game.id) help")
                }
            }
            let newOld = try #require(pack.games.first { $0.id == "new-old" })
            newOldHelpers.insert(try #require(newOld.helper))
            #expect(newOld.help?.isEmpty == false)
            let feelings = try #require(pack.games.first { $0.id == "feelings" })
            #expect(feelings.helper == nil && feelings.help == nil)
        }
        #expect(newOldHelpers.count == 4, "new-old helper is localized in all four locales")
    }

    // MARK: - Structural projections

    private func levelNumbers(_ pack: ContentPack) -> [String: [Int]] {
        Dictionary(uniqueKeysWithValues: pack.games.map { game in
            (game.id, game.levels.map(\.level))
        })
    }

    private func roundCounts(_ pack: ContentPack) -> [String: [Int]] {
        Dictionary(uniqueKeysWithValues: pack.games.map { game in
            (game.id, game.levels.map(\.rounds.count))
        })
    }

    private func payloadKinds(_ pack: ContentPack) -> [String: [String]] {
        Dictionary(uniqueKeysWithValues: pack.games.map { game in
            let kinds = game.levels.flatMap { level in
                level.rounds.map(\.payload.kind.rawValue)
            }
            return (game.id, kinds)
        })
    }
}
