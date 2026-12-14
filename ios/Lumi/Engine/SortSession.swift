import Foundation
import Observation

/// The pure round model for the sort engine.
///
/// One session plays exactly one sort round. It owns the tray selection, the
/// item → bucket placements and the hint target; it never owns a `GameSession`,
/// audio or SwiftUI. `GameShellModel` turns its outcomes into feedback/voice and
/// `SortGameView` renders the bucket board and tray.
///
/// Only the payload's `correctBucket` mapping is accepted. A wrong bucket
/// returns `.wrong` and changes nothing, so the child can try again; dropping
/// the last correct item returns `.solved`.
@MainActor
@Observable
final class SortSession {
    /// What a tap or a drop did.
    enum Outcome: Equatable {
        /// A correct placement that did not finish the round.
        case placed
        /// A wrong bucket; nothing was placed.
        case wrong
        /// The correct placement finished the round.
        case solved
        /// The event could not change anything (no selection, placed item, ...).
        case ignored
    }

    let round: RoundContent
    let payload: SortPayload
    let items: [SortItem]
    let buckets: [SortBucket]

    /// The tray item the child selected to place next.
    private(set) var selectedItemID: String?
    /// Item id → the bucket it belongs to.
    private(set) var placements: [String: String] = [:]

    private let itemsByID: [String: SortItem]
    private let bucketIDs: Set<String>

    init(round: RoundContent) {
        guard case .sort(let payload) = round.payload else {
            preconditionFailure(
                "SortSession requires a sort round; \(round.id) is \(round.payload.kind)."
            )
        }

        self.round = round
        self.payload = payload
        self.items = payload.items
        self.buckets = payload.buckets
        self.itemsByID = Dictionary(
            payload.items.map { ($0.id, $0) },
            uniquingKeysWith: { first, _ in first }
        )
        self.bucketIDs = Set(payload.buckets.map(\.id))
    }

    // MARK: - State

    /// True once every payload item sits in a bucket.
    var isSolved: Bool {
        !items.isEmpty && items.allSatisfy { isItemPlaced($0.id) }
    }

    /// The first unplaced item, for the stage-two hint.
    var hintItemID: String? {
        items.first { !isItemPlaced($0.id) }?.id
    }

    /// The bucket that first unplaced item belongs in.
    var hintBucketID: String? {
        guard let hintItemID else { return nil }
        return payload.correctBucket[hintItemID]
    }

    func isItemPlaced(_ itemID: String) -> Bool {
        placements[itemID] != nil
    }

    func placedBucket(forItem itemID: String) -> String? {
        placements[itemID]
    }

    /// The items already placed in one bucket, in content order.
    func items(inBucket bucketID: String) -> [SortItem] {
        items.filter { placements[$0.id] == bucketID }
    }

    // MARK: - Playing

    /// Selects or deselects an unplaced tray item.
    func selectItem(id: String) {
        guard !isSolved, itemsByID[id] != nil, !isItemPlaced(id) else { return }
        selectedItemID = selectedItemID == id ? nil : id
    }

    /// Places the selected item into a bucket. A wrong bucket returns `.wrong`
    /// and keeps the selection so the child can pick another bucket.
    func tapBucket(id bucketID: String) -> Outcome {
        guard !isSolved, bucketIDs.contains(bucketID) else { return .ignored }
        guard let selectedItemID else { return .ignored }
        return place(itemID: selectedItemID, inBucket: bucketID)
    }

    /// The drag path: drops an item into a bucket and returns the same
    /// outcomes as `tapBucket`.
    func drop(itemID: String, inBucket bucketID: String) -> Outcome {
        guard !isSolved,
              itemsByID[itemID] != nil,
              bucketIDs.contains(bucketID),
              !isItemPlaced(itemID)
        else { return .ignored }

        return place(itemID: itemID, inBucket: bucketID)
    }

    func reset() {
        selectedItemID = nil
        placements = [:]
    }

    // MARK: - Private

    private func place(itemID: String, inBucket bucketID: String) -> Outcome {
        guard payload.correctBucket[itemID] == bucketID else { return .wrong }

        placements[itemID] = bucketID
        if selectedItemID == itemID {
            selectedItemID = nil
        }
        return isSolved ? .solved : .placed
    }
}
