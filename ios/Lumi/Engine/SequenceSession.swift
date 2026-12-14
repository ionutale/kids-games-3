import Foundation
import Observation

/// The pure round model for the sequence engine.
///
/// One session plays exactly one round. It never owns a `GameSession`, audio or
/// UI: it only answers "was that tap the next step?", "is the round solved?" and
/// "what should be highlighted next?". `GameShellModel` turns those outcomes
/// into feedback/voice, and `SequenceGameView` renders them.
///
/// Two shapes exist in the shipped content:
/// - `order`: tap the items in `correctOrder`, one after another (the hygiene
///   steps and the small-big piles).
/// - `fill`: pair the board's `?` slots with `correctOrder`, then tap or drag
///   each payload item into its slot (the days-week/months board).
@MainActor
@Observable
final class SequenceSession {
    /// What a tap or a drop did.
    enum Outcome: Equatable {
        /// A correct step that did not finish the round.
        case placed
        /// A wrong step; nothing was placed.
        case wrong
        /// The correct step finished the round.
        case solved
        /// The event could not change anything (no selection, used item, etc.).
        case ignored
    }

    /// One interactive `?` slot on a fill board.
    struct FillSlot: Identifiable, Equatable {
        /// The scene item the child taps or drops onto (`board-day-mon`).
        let id: String
        /// The payload item that belongs here (`mon`).
        let expectedID: String
        /// The scene item's own label, normally `?`.
        let sceneLabel: String?

        var isQuestion: Bool { sceneLabel == "?" }
    }

    let round: RoundContent
    let payload: SequencePayload
    let mode: SequenceMode
    /// The fill board's slots, in board order. Empty for `order` rounds.
    let slots: [FillSlot]

    /// The order items already placed, in placement order.
    private(set) var placed: [String] = []
    /// The fill item the child selected to place next.
    private(set) var selectedItemID: String?
    /// Slot id → placed payload item id.
    private(set) var placements: [String: String] = [:]

    private let itemsByID: [String: SequenceItem]

    init(round: RoundContent) {
        guard case .sequence(let payload) = round.payload else {
            preconditionFailure(
                "SequenceSession requires a sequence round; \(round.id) is \(round.payload.kind)."
            )
        }

        self.round = round
        self.payload = payload
        self.mode = payload.mode
        self.itemsByID = Dictionary(
            payload.items.map { ($0.id, $0) },
            uniquingKeysWith: { first, _ in first }
        )

        if payload.mode == .fill {
            let questionItems = round.scene.items.filter { $0.label == "?" }
            precondition(
                questionItems.count == payload.correctOrder.count,
                """
                Sequence round \(round.id) has \(questionItems.count) '?' scene items \
                but \(payload.correctOrder.count) expected items.
                """
            )
            self.slots = zip(questionItems, payload.correctOrder).map { item, expected in
                FillSlot(id: item.id, expectedID: expected, sceneLabel: item.label)
            }
        } else {
            self.slots = []
        }

        precondition(
            !payload.correctOrder.isEmpty,
            "Sequence round \(round.id) has an empty correctOrder."
        )
    }

    // MARK: - Shared

    /// The payload items in their content order (the tray order for both modes).
    var items: [SequenceItem] { payload.items }

    var correctOrder: [String] { payload.correctOrder }

    /// True once every step of the round is complete.
    var isSolved: Bool {
        switch mode {
        case .order:
            placed.count == correctOrder.count
        case .fill:
            !slots.isEmpty && slots.allSatisfy { isSlotFilled($0.id) }
        }
    }

    /// The item the child should use next, for the stage-two hint.
    ///
    /// Order rounds follow `correctOrder`; fill rounds point at the first empty
    /// slot's expected item.
    var nextExpectedItemID: String? {
        switch mode {
        case .order:
            guard placed.count < correctOrder.count else { return nil }
            return correctOrder[placed.count]
        case .fill:
            guard let slot = slots.first(where: { !isSlotFilled($0.id) }) else { return nil }
            return slot.expectedID
        }
    }

    /// The fill slot the child should fill next, for the stage-two hint.
    var nextExpectedSlotID: String? {
        guard mode == .fill else { return nil }
        return slots.first(where: { !isSlotFilled($0.id) })?.id
    }

    func reset() {
        placed = []
        selectedItemID = nil
        placements = [:]
    }

    // MARK: - Order

    /// Taps one order item. Only `correctOrder[placed.count]` is accepted; a
    /// wrong tap returns `.wrong` and never appends.
    func tapItem(id: String) -> Outcome {
        guard mode == .order, !isSolved else { return .ignored }
        guard placed.count < correctOrder.count else { return .ignored }

        guard id == correctOrder[placed.count] else { return .wrong }
        placed.append(id)
        return isSolved ? .solved : .placed
    }

    /// The one-based rank of a placed order item, or nil while it is unplaced.
    func orderRank(for id: String) -> Int? {
        guard let index = placed.firstIndex(of: id) else { return nil }
        return index + 1
    }

    // MARK: - Fill

    /// Selects or deselects a tray item. Unknown and already-used items are
    /// ignored so a filled board cannot be disturbed.
    func selectItem(id: String) {
        guard mode == .fill, !isSolved else { return }
        guard itemsByID[id] != nil, !isItemUsed(id) else { return }
        selectedItemID = selectedItemID == id ? nil : id
    }

    /// Places the selected item into a slot. A wrong item returns `.wrong` and
    /// keeps the selection, so the child can try the same item elsewhere.
    func tapSlot(slotID: String) -> Outcome {
        guard mode == .fill, !isSolved else { return .ignored }
        guard let slot = slots.first(where: { $0.id == slotID }) else { return .ignored }
        guard !isSlotFilled(slotID) else { return .ignored }
        guard let selectedItemID else { return .ignored }

        return place(itemID: selectedItemID, in: slot)
    }

    /// The drag path: drops an item onto a slot and returns the same outcomes
    /// as `tapSlot`.
    func drop(itemID: String, onSlot slotID: String) -> Outcome {
        guard mode == .fill, !isSolved else { return .ignored }
        guard itemsByID[itemID] != nil, !isItemUsed(itemID) else { return .ignored }
        guard let slot = slots.first(where: { $0.id == slotID }) else { return .ignored }
        guard !isSlotFilled(slotID) else { return .ignored }

        return place(itemID: itemID, in: slot)
    }

    func placedItemID(forSlot slotID: String) -> String? {
        placements[slotID]
    }

    func isSlotFilled(_ slotID: String) -> Bool {
        placements[slotID] != nil
    }

    func isItemUsed(_ itemID: String) -> Bool {
        placements.values.contains(itemID)
    }

    /// What a slot shows: the placed item's label, else the scene's own label
    /// (`?` for an empty slot, or the fixed day/month name).
    func displayLabel(forSlot slotID: String) -> String? {
        guard let slot = slots.first(where: { $0.id == slotID }) else { return nil }
        if let placedID = placements[slotID] {
            return itemsByID[placedID]?.label ?? placedID
        }
        return slot.sceneLabel
    }

    // MARK: - Private

    private func place(itemID: String, in slot: FillSlot) -> Outcome {
        guard itemID == slot.expectedID else { return .wrong }

        placements[slot.id] = itemID
        if selectedItemID == itemID {
            selectedItemID = nil
        }
        return isSolved ? .solved : .placed
    }
}
