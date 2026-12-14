import Foundation
import Observation

/// The pure round model for the spell engine.
///
/// One session plays exactly one spell round. It owns the letter tiles, the used
/// set and the placed prefix; it never owns audio or SwiftUI. The tray may carry
/// duplicate letters, so every tray position gets its own stable tile id.
///
/// Only the next word letter is accepted. A wrong tile returns `.wrong` and
/// stays in the tray; placing the last letter returns `.solved`.
@MainActor
@Observable
final class SpellSession {
    /// What a tile tap did.
    enum Outcome: Equatable {
        /// A correct letter that did not finish the word.
        case placed
        /// A wrong letter; the tile stays unused.
        case wrong
        /// The correct letter finished the word.
        case solved
        /// The tap could not change anything (used tile, solved, ...).
        case ignored
    }

    /// One distinct tappable tray position. Duplicate letters are different
    /// tiles because the id includes the tray index.
    struct Tile: Identifiable, Equatable {
        let id: String
        let letter: String
    }

    let round: RoundContent
    let payload: SpellPayload
    let word: String
    /// The word's letters in order. The tray can be longer (decoys) and can
    /// repeat a letter.
    let letters: [String]
    let tiles: [Tile]

    private(set) var placedTileIDs: [String] = []
    private(set) var usedTileIDs: Set<String> = []

    private let tilesByID: [String: Tile]

    init(round: RoundContent) {
        guard case .spell(let payload) = round.payload else {
            preconditionFailure(
                "SpellSession requires a spell round; \(round.id) is \(round.payload.kind)."
            )
        }

        self.round = round
        self.payload = payload
        self.word = payload.word
        self.letters = payload.letters
        self.tiles = payload.tray.enumerated().map { index, letter in
            Tile(id: "tile-\(index)", letter: letter)
        }
        self.tilesByID = Dictionary(
            self.tiles.map { ($0.id, $0) },
            uniquingKeysWith: { first, _ in first }
        )
    }

    // MARK: - State

    var isSolved: Bool {
        !letters.isEmpty && placedTileIDs.count == letters.count
    }

    /// The letter the child must tap next, or nil once the word is complete.
    var nextLetter: String? {
        guard placedTileIDs.count < letters.count else { return nil }
        return letters[placedTileIDs.count]
    }

    /// The letters accepted so far, left to right.
    var placedWord: String {
        placedLetters.joined()
    }

    var placedLetters: [String] {
        placedTileIDs.compactMap { tilesByID[$0]?.letter }
    }

    /// The unused tray tiles that carry the next letter. Tapping any one of them
    /// is accepted; duplicates are all highlighted.
    var hintTileIDs: [String] {
        guard let nextLetter else { return [] }
        return tiles
            .filter { !usedTileIDs.contains($0.id) && $0.letter == nextLetter }
            .map(\.id)
    }

    func isTileUsed(_ tileID: String) -> Bool {
        usedTileIDs.contains(tileID)
    }

    // MARK: - Playing

    /// Taps one tray tile. Only the next word letter is accepted.
    func tapTile(id tileID: String) -> Outcome {
        guard !isSolved, let tile = tilesByID[tileID] else { return .ignored }
        guard !usedTileIDs.contains(tileID) else { return .ignored }
        guard let nextLetter, tile.letter == nextLetter else { return .wrong }

        usedTileIDs.insert(tileID)
        placedTileIDs.append(tileID)
        return isSolved ? .solved : .placed
    }

    func reset() {
        placedTileIDs = []
        usedTileIDs = []
    }
}
