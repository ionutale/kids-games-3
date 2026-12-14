import SwiftUI
import UIKit

/// The sequence engine's board and tray.
///
/// Order rounds show either the small-big pile groups (one 64 pt+ button per
/// pile) or the payload tray of steps. Fill rounds show the board built from the
/// scene items — fixed day/month names and interactive `?` slots — above the
/// payload tray. The view owns one `SequenceSession` in `@State`; `GameScreen`
/// keys it by `round.id`, so each round starts from an empty board.
///
/// Interaction:
/// - Tap an order item: only the next expected item is accepted.
/// - Fill: tap an item to select it and tap a slot, or drag an item 8 pt+ onto a
///   slot. Both paths report the same `SequenceSession.Outcome`.
///
/// At hint stage two the next expected item and fill slot are outlined in honey
/// and expose the accessibility value `hint`. Filled slots expose `filled`;
/// selected tray items expose `selected`.
struct SequenceGameView: View {
    let round: RoundContent
    let phase: GameSession.Phase
    let hintStage: Int
    let shakeTrigger: Int
    let onInteraction: () -> Void
    let onPlace: () -> Void
    let onAnswer: (Bool) -> Void

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var session: SequenceSession
    @State private var shakes: CGFloat = 0
    @State private var slotFrames: [String: CGRect] = [:]
    @State private var dragItemID: String?
    @State private var dropTargetSlotID: String?

    private static let coordinateSpace = "sequence.board"

    init(
        round: RoundContent,
        phase: GameSession.Phase,
        hintStage: Int,
        shakeTrigger: Int,
        onInteraction: @escaping () -> Void,
        onPlace: @escaping () -> Void,
        onAnswer: @escaping (Bool) -> Void
    ) {
        self.round = round
        self.phase = phase
        self.hintStage = hintStage
        self.shakeTrigger = shakeTrigger
        self.onInteraction = onInteraction
        self.onPlace = onPlace
        self.onAnswer = onAnswer
        _session = State(initialValue: SequenceSession(round: round))
    }

    private var isRegular: Bool {
        horizontalSizeClass == .regular
    }

    private var isAnswerable: Bool {
        phase == .playing || phase == .wrong
    }

    private var isHintStage: Bool {
        hintStage >= HintRules.maximumStage
    }

    private var hintItemID: String? {
        isHintStage ? session.nextExpectedItemID : nil
    }

    private var hintSlotID: String? {
        isHintStage ? session.nextExpectedSlotID : nil
    }

    /// small-big is the only order round whose options are scene piles.
    private var isPileOrder: Bool {
        session.mode == .order
            && round.scene.layout == .fruitGroup
            && session.items.allSatisfy { $0.id.hasPrefix("pile-") }
    }

    private var piles: [SequencePile] {
        SequencePileGrouping.groups(from: round.scene.items)
    }

    var body: some View {
        VStack(spacing: isRegular ? 18 : 14) {
            if session.mode == .fill {
                fillBoard
                fillTray
            } else if isPileOrder {
                pileBoard
            } else {
                orderTray
            }
        }
        .coordinateSpace(name: Self.coordinateSpace)
        .modifier(AnswerShake(animatableData: shakes))
        .onChange(of: shakeTrigger) { _, _ in
            guard !reduceMotion else { return }
            withAnimation(.linear(duration: 0.4)) {
                shakes += 1
            }
        }
        .onPreferenceChange(SlotFramesKey.self) { frames in
            slotFrames = frames
        }
    }

    // MARK: - Order: piles

    private var pileBoard: some View {
        HStack(alignment: .top, spacing: 10) {
            ForEach(piles) { pile in
                pileButton(pile)
                    .frame(maxWidth: .infinity)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 6)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("sequence.board")
    }

    private func pileButton(_ pile: SequencePile) -> some View {
        let rank = session.orderRank(for: pile.id)
        let isHint = hintItemID == pile.id && rank == nil
        let isPlaced = rank != nil
        let label = pileLabel(pile)

        return ZStack(alignment: .topTrailing) {
            Button {
                guard isAnswerable else { return }
                onInteraction()
                handle(session.tapItem(id: pile.id))
            } label: {
                PileArtView(items: pile.items)
                    .frame(minWidth: Metrics.tapTarget, minHeight: Metrics.tapTarget)
                    .frame(maxWidth: .infinity)
                    .frame(height: isRegular ? 104 : 92)
                    .background {
                        RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                            .fill(isHint ? Theme.honey.opacity(0.26) : Theme.card)
                    }
                    .overlay {
                        RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                            .stroke(isHint ? Theme.honey : Theme.line, lineWidth: isHint ? 3 : 2)
                    }
                    .contentShape(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            }
            .buttonStyle(CardPressStyle())
            .disabled(!isAnswerable || isPlaced)
            .accessibilityElement(children: .ignore)
            .accessibilityIdentifier("sequence.item.\(pile.id)")
            .accessibilityLabel(label)
            .accessibilityValue(isHint ? "hint" : "")
            .accessibilityAddTraits(.isButton)

            if let rank {
                RankBadge(rank: rank, identifier: "sequence.rank.\(pile.id)")
            }
        }
    }

    /// A pile is named by its fruit, never by its count: the count is the answer.
    private func pileLabel(_ pile: SequencePile) -> String {
        guard let key = pile.items.compactMap({ $0.art?.key }).first else {
            return "Pile"
        }
        return SceneModel.humanizedArtName(key)
    }

    // MARK: - Order: steps

    private var orderTray: some View {
        LazyVGrid(
            columns: [GridItem(.adaptive(minimum: isRegular ? 150 : 100), spacing: 12)],
            spacing: 12
        ) {
            ForEach(session.items) { item in
                orderItemButton(item)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("sequence.tray")
    }

    private func orderItemButton(_ item: SequenceItem) -> some View {
        let rank = session.orderRank(for: item.id)
        let isHint = hintItemID == item.id && rank == nil
        let isPlaced = rank != nil
        let content = OptionArtContent(option: item.choiceOption)

        return ZStack(alignment: .topTrailing) {
            Button {
                guard isAnswerable else { return }
                onInteraction()
                handle(session.tapItem(id: item.id))
            } label: {
                OptionArtView(option: item.choiceOption)
                    .padding(12)
                    .frame(maxWidth: .infinity)
                    .frame(minWidth: Metrics.tapTarget, minHeight: Metrics.tapTarget)
                    .background {
                        RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                            .fill(isHint ? Theme.honey.opacity(0.26) : Theme.card)
                    }
                    .overlay {
                        RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                            .stroke(isHint ? Theme.honey : Theme.line, lineWidth: isHint ? 3 : 2)
                    }
                    .contentShape(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            }
            .buttonStyle(CardPressStyle())
            .disabled(!isAnswerable || isPlaced)
            .accessibilityElement(children: .ignore)
            .accessibilityIdentifier("sequence.item.\(item.id)")
            .accessibilityLabel(content.accessibilityLabel)
            .accessibilityValue(isHint ? "hint" : "")
            .accessibilityAddTraits(.isButton)

            if let rank {
                RankBadge(rank: rank, identifier: "sequence.rank.\(item.id)")
            }
        }
    }

    // MARK: - Fill: board

    private var fillBoard: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(round.scene.items) { item in
                    if session.slots.contains(where: { $0.id == item.id }) {
                        slotTile(item)
                    } else {
                        fixedTile(item)
                    }
                }
            }
            .padding(.vertical, 4)
        }
        .scrollBounceBehavior(.basedOnSize)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("sequence.board")
    }

    private func fixedTile(_ item: SceneItem) -> some View {
        Text(item.label ?? "")
            .font(Theme.font(isRegular ? 20 : 17, weight: .bold))
            .foregroundStyle(Theme.inkSoft)
            .lineLimit(1)
            .minimumScaleFactor(0.5)
            .frame(minWidth: Metrics.tapTarget, minHeight: Metrics.tapTarget)
            .padding(.horizontal, 6)
            .background {
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(Theme.card.opacity(0.55))
            }
            .overlay {
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(Theme.line, lineWidth: 2)
            }
    }

    private func slotTile(_ item: SceneItem) -> some View {
        let isFilled = session.isSlotFilled(item.id)
        let isHint = hintSlotID == item.id && !isFilled
        let isDropTarget = dropTargetSlotID == item.id
        let label = session.displayLabel(forSlot: item.id)

        return Button {
            guard isAnswerable else { return }
            onInteraction()
            handle(session.tapSlot(slotID: item.id))
        } label: {
            Text(label ?? "?")
                .font(Theme.font(isFilled ? 18 : 26, weight: .bold))
                .foregroundStyle(isFilled ? Theme.ink : Theme.inkSoft)
                .lineLimit(1)
                .minimumScaleFactor(0.45)
                .frame(minWidth: 70, minHeight: Metrics.tapTarget)
                .padding(.horizontal, 6)
                .background {
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .fill(
                            isFilled
                                ? Theme.leaf.opacity(0.20)
                                : (isHint ? Theme.honey.opacity(0.24) : Theme.card)
                        )
                }
                .overlay {
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .stroke(
                            isDropTarget ? Theme.coral : (isHint ? Theme.honey : Theme.line),
                            style: StrokeStyle(
                                lineWidth: isDropTarget || isHint ? 3 : 2,
                                dash: isFilled ? [] : [6, 4]
                            )
                        )
                }
                .contentShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(CardPressStyle())
        .disabled(!isAnswerable || isFilled)
        .accessibilityIdentifier("sequence.slot.\(item.id)")
        .accessibilityLabel(label ?? "?")
        .accessibilityValue(isFilled ? "filled" : (isHint ? "hint" : ""))
        .accessibilityAddTraits(.isButton)
        .background {
            GeometryReader { proxy in
                Color.clear.preference(
                    key: SlotFramesKey.self,
                    value: [item.id: proxy.frame(in: .named(Self.coordinateSpace))]
                )
            }
        }
    }

    // MARK: - Fill: tray

    private var fillTray: some View {
        LazyVGrid(
            columns: [GridItem(.adaptive(minimum: isRegular ? 150 : 100), spacing: 12)],
            spacing: 12
        ) {
            ForEach(session.items) { item in
                fillItemButton(item)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("sequence.tray")
    }

    private func fillItemButton(_ item: SequenceItem) -> some View {
        let isSelected = session.selectedItemID == item.id
        let isUsed = session.isItemUsed(item.id)
        let isHint = hintItemID == item.id && !isUsed
        let content = OptionArtContent(option: item.choiceOption)
        let value = isSelected ? "selected" : (isHint ? "hint" : "")

        return Button {
            guard isAnswerable else { return }
            onInteraction()
            session.selectItem(id: item.id)
        } label: {
            OptionArtView(option: item.choiceOption)
                .padding(12)
                .frame(maxWidth: .infinity)
                .frame(minWidth: Metrics.tapTarget, minHeight: Metrics.tapTarget)
                .background {
                    RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                        .fill(
                            isSelected
                                ? Theme.sky.opacity(0.22)
                                : (isHint ? Theme.honey.opacity(0.24) : Theme.card)
                        )
                }
                .overlay {
                    RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                        .stroke(
                            isSelected ? Theme.sky : (isHint ? Theme.honey : Theme.line),
                            lineWidth: isSelected || isHint ? 3 : 2
                        )
                }
                .contentShape(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        }
        .buttonStyle(CardPressStyle())
        .disabled(!isAnswerable || isUsed)
        .opacity(isUsed ? 0.45 : (dragItemID == item.id ? 0.55 : 1))
        .accessibilityElement(children: .ignore)
        .accessibilityIdentifier("sequence.item.\(item.id)")
        .accessibilityLabel(content.accessibilityLabel)
        .accessibilityValue(value)
        .accessibilityAddTraits(.isButton)
        .simultaneousGesture(dragGesture(for: item.id))
    }

    // MARK: - Interaction

    private func handle(_ outcome: SequenceSession.Outcome) {
        switch outcome {
        case .placed:
            onPlace()
        case .wrong:
            onAnswer(false)
        case .solved:
            onPlace()
            onAnswer(true)
        case .ignored:
            break
        }
    }

    /// A drag of 8 pt+ drops the item on the slot under the finger. The slot
    /// frames come from the board's named coordinate space, so the tray and the
    /// board can live in different stacks.
    private func dragGesture(for itemID: String) -> some Gesture {
        DragGesture(minimumDistance: 8, coordinateSpace: .named(Self.coordinateSpace))
            .onChanged { value in
                guard isAnswerable else { return }
                dragItemID = itemID
                dropTargetSlotID = slotID(at: value.location)
            }
            .onEnded { value in
                defer {
                    dragItemID = nil
                    dropTargetSlotID = nil
                }
                guard isAnswerable else { return }
                onInteraction()
                guard let slotID = slotID(at: value.location) else { return }
                handle(session.drop(itemID: itemID, onSlot: slotID))
            }
    }

    private func slotID(at point: CGPoint) -> String? {
        slotFrames
            .filter { !session.isSlotFilled($0.key) }
            .first { $0.value.contains(point) }?
            .key
    }
}

// MARK: - Badges

/// The small numbered badge that shows a placed step's rank.
private struct RankBadge: View {
    let rank: Int
    let identifier: String

    var body: some View {
        Text("\(rank)")
            .font(Theme.font(16, weight: .heavy))
            .foregroundStyle(.white)
            .frame(width: 26, height: 26)
            .background(Circle().fill(Theme.leaf))
            .overlay {
                Circle().stroke(Theme.card, lineWidth: 2)
            }
            .padding(6)
            .allowsHitTesting(false)
            .accessibilityElement(children: .ignore)
            .accessibilityIdentifier(identifier)
            .accessibilityLabel("\(rank)")
            .accessibilityValue("\(rank)")
    }
}

// MARK: - Piles

/// One small-big pile: the scene items that share the `pile-<n>` prefix.
struct SequencePile: Identifiable, Equatable {
    let id: String
    let items: [SceneItem]
}

enum SequencePileGrouping {
    /// `pile-1-3` → `pile-1`; anything else does not belong to a pile.
    static func pileID(forSceneItemID id: String) -> String? {
        let parts = id.split(separator: "-")
        guard parts.count >= 3, parts[0] == "pile" else { return nil }
        return "\(parts[0])-\(parts[1])"
    }

    /// Groups scene items by pile, preserving first-appearance order.
    static func groups(from items: [SceneItem]) -> [SequencePile] {
        var order: [String] = []
        var grouped: [String: [SceneItem]] = [:]

        for item in items {
            guard let pileID = pileID(forSceneItemID: item.id) else { continue }
            if grouped[pileID] == nil {
                order.append(pileID)
            }
            grouped[pileID, default: []].append(item)
        }

        return order.map { SequencePile(id: $0, items: grouped[$0] ?? []) }
    }
}

/// The fruits of one pile, laid out small enough that five fit in one button.
private struct PileArtView: View {
    let items: [SceneItem]

    private var tile: CGFloat {
        items.count <= 1 ? 40 : 20
    }

    private var columns: Int {
        min(max(items.count, 1), 3)
    }

    var body: some View {
        LazyVGrid(
            columns: Array(repeating: GridItem(.fixed(tile), spacing: 2), count: columns),
            spacing: 2
        ) {
            ForEach(items) { item in
                if let key = item.art?.key, let image = ArtCatalog.image(for: key) {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFit()
                        .frame(width: tile, height: tile)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityHidden(true)
    }
}

private struct SlotFramesKey: PreferenceKey {
    nonisolated(unsafe) static var defaultValue: [String: CGRect] = [:]

    static func reduce(value: inout [String: CGRect], nextValue: () -> [String: CGRect]) {
        value.merge(nextValue()) { _, new in new }
    }
}

extension SequenceItem {
    /// The tray renders sequence items with the same art/label view as choice
    /// options; this bridges the two payload shapes.
    var choiceOption: ChoiceOption {
        ChoiceOption(id: id, label: label, art: art, accessibilityLabel: nil)
    }
}
