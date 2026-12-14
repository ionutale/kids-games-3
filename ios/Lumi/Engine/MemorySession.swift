import Foundation
import Observation

/// The pure round model for the memory engine.
///
/// One session plays exactly one memory round. It owns the face-up pair and the
/// matched set; it never owns a timer or audio. `MemoryGameView` schedules the
/// 900 ms mismatch delay and calls `flipBack()`.
///
/// Two taps flip two cards. A matching pair stays up and is marked matched; a
/// mismatch stays up until `flipBack()`, so the child can look at both pictures.
/// Matching every pair returns `.solved`.
@MainActor
@Observable
final class MemorySession {
    /// What a card tap did.
    enum Outcome: Equatable {
        /// The first card of a pair is face up.
        case first
        /// The second card completed a non-final pair.
        case match
        /// The two cards do not match; both stay up until `flipBack()`.
        case mismatch
        /// The second card completed the final pair.
        case solved
        /// The tap could not change anything (matched, face up, two already up).
        case ignored
    }

    let round: RoundContent
    let payload: MemoryPayload
    let cards: [MemoryCard]
    let columns: Int

    /// The cards turned face up by the current pair, in tap order.
    private(set) var faceUpIDs: [String] = []
    private(set) var matchedIDs: Set<String> = []

    private let cardsByID: [String: MemoryCard]

    init(round: RoundContent) {
        guard case .memory(let payload) = round.payload else {
            preconditionFailure(
                "MemorySession requires a memory round; \(round.id) is \(round.payload.kind)."
            )
        }

        self.round = round
        self.payload = payload
        self.cards = payload.cards
        self.columns = max(payload.columns, 1)
        self.cardsByID = Dictionary(
            payload.cards.map { ($0.id, $0) },
            uniquingKeysWith: { first, _ in first }
        )
    }

    // MARK: - State

    var isSolved: Bool {
        !cards.isEmpty && matchedIDs.count == cards.count
    }

    /// The first unmatched pair's two card ids, for the stage-two hint.
    var hintCardIDs: [String] {
        guard let first = cards.first(where: { !isMatched($0.id) }) else { return [] }
        return cards.filter { $0.pairID == first.pairID }.map(\.id)
    }

    /// A face-up card includes a matched card, which stays visible.
    func isFaceUp(_ cardID: String) -> Bool {
        faceUpIDs.contains(cardID) || matchedIDs.contains(cardID)
    }

    func isMatched(_ cardID: String) -> Bool {
        matchedIDs.contains(cardID)
    }

    // MARK: - Playing

    /// Flips one card. A third card, a matched card or the same card again is
    /// ignored while the pair is still visible.
    func tapCard(id cardID: String) -> Outcome {
        guard !isSolved, cardsByID[cardID] != nil else { return .ignored }
        guard !isMatched(cardID), !faceUpIDs.contains(cardID) else { return .ignored }
        guard faceUpIDs.count < 2 else { return .ignored }

        faceUpIDs.append(cardID)
        guard faceUpIDs.count == 2 else { return .first }

        let first = cardsByID[faceUpIDs[0]]
        let second = cardsByID[faceUpIDs[1]]

        guard first?.pairID == second?.pairID else { return .mismatch }

        matchedIDs.formUnion(faceUpIDs)
        faceUpIDs = []
        return isSolved ? .solved : .match
    }

    /// Ends the mismatch pause: both cards turn face down again.
    func flipBack() {
        guard !isSolved else { return }
        faceUpIDs = []
    }

    func reset() {
        faceUpIDs = []
        matchedIDs = []
    }
}
