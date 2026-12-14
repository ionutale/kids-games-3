import SwiftUI
import UIKit

/// The sort engine's bucket board and item tray.
///
/// The round scene is an empty `itemRow`/`image`; the payload carries every
/// picture and bucket. The child taps an item, then a bucket, or drags an item
/// 8 pt+ onto a bucket. The view owns one `SortSession` in `@State` and never
/// decides correctness: the session returns `.placed`, `.wrong` or `.solved`.
///
/// At hint stage two the next unplaced item and its bucket get a honey outline
/// and the accessibility value `hint`. Placed items render inside their bucket.
/// Wrong placements shake through the shared `AnswerShake`; Reduce Motion keeps
/// the board still.
struct SortGameView: View {
    let phase: GameSession.Phase
    let hintStage: Int
    let shakeTrigger: Int
    let feedback: GameFeedback?
    let onInteraction: () -> Void
    let onPlace: () -> Void
    let onAnswer: (Bool) -> Void

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var session: SortSession
    @State private var shakes: CGFloat = 0
    @State private var bucketFrames: [String: CGRect] = [:]
    @State private var draggingItemID: String?
    @State private var dropTargetBucketID: String?

    private static let coordinateSpace = "sort.board"

    init(
        round: RoundContent,
        phase: GameSession.Phase,
        hintStage: Int,
        shakeTrigger: Int,
        feedback: GameFeedback?,
        onInteraction: @escaping () -> Void,
        onPlace: @escaping () -> Void,
        onAnswer: @escaping (Bool) -> Void
    ) {
        self.phase = phase
        self.hintStage = hintStage
        self.shakeTrigger = shakeTrigger
        self.feedback = feedback
        self.onInteraction = onInteraction
        self.onPlace = onPlace
        self.onAnswer = onAnswer
        _session = State(initialValue: SortSession(round: round))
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
        isHintStage ? session.hintItemID : nil
    }

    private var hintBucketID: String? {
        isHintStage ? session.hintBucketID : nil
    }

    /// Wrong attempts and a memory-style mismatch both shake the board.
    private var wrongPulse: Int {
        shakeTrigger + (feedback == .wrong ? 1 : 0)
    }

    var body: some View {
        VStack(spacing: isRegular ? 18 : 14) {
            bucketBoard
            itemTray
        }
        .coordinateSpace(name: Self.coordinateSpace)
        .modifier(AnswerShake(animatableData: shakes))
        .onChange(of: wrongPulse) { _, _ in
            guard feedback == .wrong, !reduceMotion else { return }
            withAnimation(.linear(duration: 0.4)) {
                shakes += 1
            }
        }
        .onPreferenceChange(SortBucketFramesKey.self) { frames in
            bucketFrames = frames
        }
    }

    // MARK: - Buckets

    private var bucketBoard: some View {
        LazyVGrid(
            columns: [GridItem(.adaptive(minimum: isRegular ? 150 : 104), spacing: 10)],
            spacing: 10
        ) {
            ForEach(session.buckets) { bucket in
                bucketButton(bucket)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("sort.board")
    }

    private func bucketButton(_ bucket: SortBucket) -> some View {
        let isHint = hintBucketID == bucket.id
        let isDropTarget = dropTargetBucketID == bucket.id
        let placed = session.items(inBucket: bucket.id)
        let label = bucketLabel(bucket)

        return Button {
            guard isAnswerable else { return }
            onInteraction()
            handle(session.tapBucket(id: bucket.id))
        } label: {
            VStack(spacing: 6) {
                Text(label)
                    .font(Theme.font(isRegular ? 18 : 16, weight: .heavy))
                    .foregroundStyle(Theme.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)

                placedItems(placed)
            }
            .frame(maxWidth: .infinity)
            .frame(minWidth: Metrics.tapTarget, minHeight: Metrics.tapTarget + 12)
            .padding(8)
            .background {
                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                    .fill(isHint ? Theme.honey.opacity(0.24) : Theme.card)
            }
            .overlay {
                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                    .stroke(
                        isDropTarget ? Theme.coral : (isHint ? Theme.honey : Theme.line),
                        style: StrokeStyle(
                            lineWidth: isDropTarget || isHint ? 3 : 2,
                            dash: [7, 5]
                        )
                    )
            }
            .contentShape(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        }
        .buttonStyle(CardPressStyle())
        .disabled(!isAnswerable)
        .accessibilityElement(children: .ignore)
        .accessibilityIdentifier("sort.bucket.\(bucket.id)")
        .accessibilityLabel(label)
        .accessibilityValue(isHint ? "hint" : (placed.isEmpty ? "" : "filled"))
        .accessibilityAddTraits(.isButton)
        .background {
            GeometryReader { proxy in
                Color.clear.preference(
                    key: SortBucketFramesKey.self,
                    value: [bucket.id: proxy.frame(in: .named(Self.coordinateSpace))]
                )
            }
        }
    }

    /// The items already sorted into this bucket, as small non-interactive art.
    @ViewBuilder
    private func placedItems(_ items: [SortItem]) -> some View {
        if items.isEmpty {
            Text(" ")
                .font(Theme.font(12))
                .frame(height: 20)
                .accessibilityHidden(true)
        } else {
            LazyVGrid(
                columns: Array(repeating: GridItem(.fixed(18), spacing: 2), count: 4),
                spacing: 2
            ) {
                ForEach(items) { item in
                    itemArt(item, side: 18)
                }
            }
            .frame(maxWidth: .infinity)
            .accessibilityHidden(true)
        }
    }

    private func bucketLabel(_ bucket: SortBucket) -> String {
        if let label = bucket.label, !label.isEmpty { return label }
        if let key = bucket.art?.key { return SceneModel.humanizedArtName(key) }
        return "Bucket"
    }

    // MARK: - Tray

    private var itemTray: some View {
        LazyVGrid(
            columns: [GridItem(.adaptive(minimum: isRegular ? 140 : 92), spacing: 10)],
            spacing: 10
        ) {
            ForEach(session.items.filter { !session.isItemPlaced($0.id) }) { item in
                itemButton(item)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("sort.tray")
    }

    private func itemButton(_ item: SortItem) -> some View {
        let isSelected = session.selectedItemID == item.id
        let isHint = hintItemID == item.id
        let value = isSelected ? "selected" : (isHint ? "hint" : "")

        return Button {
            guard isAnswerable else { return }
            onInteraction()
            session.selectItem(id: item.id)
        } label: {
            VStack(spacing: 6) {
                itemArt(item, side: isRegular ? 68 : 56)

                if let label = item.label, !label.isEmpty {
                    Text(label)
                        .font(Theme.font(15, weight: .bold))
                        .foregroundStyle(Theme.ink)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                }
            }
            .frame(maxWidth: .infinity)
            .frame(minWidth: Metrics.tapTarget, minHeight: Metrics.tapTarget)
            .padding(10)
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
        .disabled(!isAnswerable)
        .opacity(draggingItemID == item.id ? 0.55 : 1)
        .accessibilityElement(children: .ignore)
        .accessibilityIdentifier("sort.item.\(item.id)")
        .accessibilityLabel(itemLabel(item))
        .accessibilityValue(value)
        .accessibilityAddTraits(.isButton)
        .simultaneousGesture(dragGesture(for: item.id))
    }

    @ViewBuilder
    private func itemArt(_ item: SortItem, side: CGFloat) -> some View {
        if let key = item.art?.key, let image = ArtCatalog.image(for: key) {
            Image(uiImage: image)
                .resizable()
                .scaledToFit()
                .frame(width: side, height: side)
        } else if let label = item.label, !label.isEmpty {
            Text(label)
                .font(Theme.font(side * 0.62, weight: .bold))
                .foregroundStyle(Theme.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .frame(width: side, height: side)
        } else {
            Image(systemName: "questionmark")
                .font(.system(size: side * 0.5, weight: .bold))
                .foregroundStyle(Theme.inkSoft)
                .frame(width: side, height: side)
        }
    }

    private func itemLabel(_ item: SortItem) -> String {
        if let label = item.accessibilityLabel, !label.isEmpty { return label }
        if let label = item.label, !label.isEmpty { return label }
        if let key = item.art?.key { return SceneModel.humanizedArtName(key) }
        return "Item"
    }

    // MARK: - Interaction

    private func handle(_ outcome: SortSession.Outcome) {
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

    /// A drag of 8 pt+ drops the item into the bucket under the finger. Bucket
    /// frames come from the board's named coordinate space, so the tray and the
    /// buckets can live in different stacks.
    private func dragGesture(for itemID: String) -> some Gesture {
        DragGesture(minimumDistance: 8, coordinateSpace: .named(Self.coordinateSpace))
            .onChanged { value in
                guard isAnswerable else { return }
                draggingItemID = itemID
                dropTargetBucketID = bucketID(at: value.location)
            }
            .onEnded { value in
                defer {
                    draggingItemID = nil
                    dropTargetBucketID = nil
                }
                guard isAnswerable else { return }
                onInteraction()
                guard let bucketID = bucketID(at: value.location) else { return }
                handle(session.drop(itemID: itemID, inBucket: bucketID))
            }
    }

    private func bucketID(at point: CGPoint) -> String? {
        bucketFrames.first { $0.value.contains(point) }?.key
    }
}

private struct SortBucketFramesKey: PreferenceKey {
    nonisolated(unsafe) static var defaultValue: [String: CGRect] = [:]

    static func reduce(value: inout [String: CGRect], nextValue: () -> [String: CGRect]) {
        value.merge(nextValue()) { _, new in new }
    }
}
