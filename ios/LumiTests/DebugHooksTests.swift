import Foundation
import Testing
@testable import Lumi

#if DEBUG
/// Task 24's launch-flag parser: the enabled path reads every flag and the
/// disabled path (Release's contract) returns defaults no matter what arrives.
@Suite struct DebugHooksTests {
    @Test func disabledParsingIgnoresEveryFlagAndReturnsDefaults() {
        let arguments = [
            "-openGame", "adding",
            "-openLevel", "5",
            "-unlockAll",
            "-freshProgress",
            "-lang", "de",
            "-homeFixture"
        ]

        let hooks = DebugHooks.parse(arguments, enabled: false)

        #expect(hooks == DebugHooks.defaults)
        #expect(hooks.openGameID == nil)
        #expect(hooks.openLevel == 1)
        #expect(hooks.unlockAll == false)
        #expect(hooks.freshProgress == false)
        #expect(hooks.language == nil)
        #expect(hooks.homeFixture == false)
    }

    @Test func enabledParsingReadsEveryFlag() {
        let arguments = [
            "/path/to/Lumi",
            "-openGame", "memory",
            "-openLevel", "3",
            "-unlockAll",
            "-freshProgress",
            "-lang", "it",
            "-homeFixture"
        ]

        let hooks = DebugHooks.parse(arguments, enabled: true)

        #expect(hooks.openGameID == "memory")
        #expect(hooks.openLevel == 3)
        #expect(hooks.unlockAll)
        #expect(hooks.freshProgress)
        #expect(hooks.language == "it")
        #expect(hooks.homeFixture)
    }

    @Test func missingValuesKeepDefaultsAndDoNotSwallowTheNextFlag() {
        let missingGame = DebugHooks.parse(["-openGame"], enabled: true)
        #expect(missingGame.openGameID == nil)

        let missingLevel = DebugHooks.parse(["-openLevel"], enabled: true)
        #expect(missingLevel.openLevel == 1)

        let missingLanguage = DebugHooks.parse(["-lang"], enabled: true)
        #expect(missingLanguage.language == nil)

        // A flag cannot be another flag's value: `-unlockAll` still applies.
        let gameFollowedByFlag = DebugHooks.parse(
            ["-openGame", "-unlockAll"],
            enabled: true
        )
        #expect(gameFollowedByFlag.openGameID == nil)
        #expect(gameFollowedByFlag.unlockAll)
    }

    @Test func malformedValuesAreIgnored() {
        let malformedLevel = DebugHooks.parse(["-openLevel", "five"], enabled: true)
        #expect(malformedLevel.openLevel == 1)

        let zeroLevel = DebugHooks.parse(["-openLevel", "0"], enabled: true)
        #expect(zeroLevel.openLevel == 1)

        let negativeLevel = DebugHooks.parse(["-openLevel", "-2"], enabled: true)
        #expect(negativeLevel.openLevel == 1)

        let emptyLanguage = DebugHooks.parse(["-lang", ""], enabled: true)
        #expect(emptyLanguage.language == nil)
    }

    @Test func unknownFlagsAndRepeatedFlagsAreHarmless() {
        let unknown = DebugHooks.parse(
            ["-notAFlag", "value", "-AppleLanguages", "(en)"],
            enabled: true
        )
        #expect(unknown == DebugHooks.defaults)

        // The last value wins and booleans stay true.
        let repeated = DebugHooks.parse(
            ["-openGame", "adding", "-openGame", "letters", "-unlockAll", "-unlockAll"],
            enabled: true
        )
        #expect(repeated.openGameID == "letters")
        #expect(repeated.unlockAll)
    }

    @Test func anEmptyArgumentListIsTheDefaultHookSet() {
        #expect(DebugHooks.parse([], enabled: true) == DebugHooks.defaults)
        #expect(DebugHooks.parse([], enabled: false) == DebugHooks.defaults)
    }
}
#endif
