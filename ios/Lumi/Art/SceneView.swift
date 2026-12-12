import SwiftUI

/// A scene that cannot be rendered as requested.
///
/// Task 12 implements the Numbers and Letters layouts only. A layout that the
/// generator can emit but the app cannot draw yet fails validation loudly and
/// renders a visible failure state instead of crashing or showing a blank card.
enum SceneViewError: Error, Equatable, LocalizedError {
    case unsupportedLayout(SceneLayout)
    case emptyScene(SceneLayout)
    case missingAssetKey(SceneLayout)
    case missingArt(String)

    var errorDescription: String? {
        switch self {
        case .unsupportedLayout(let layout):
            return "The '\(layout.rawValue)' scene layout is not implemented yet."
        case .emptyScene(let layout):
            return "The '\(layout.rawValue)' scene has no renderable items."
        case .missingAssetKey(let layout):
            return "The '\(layout.rawValue)' scene has no assetKey."
        case .missingArt(let key):
            return "No bundled art imageset exists for '\(key.isEmpty ? "<empty>" : key)'."
        }
    }
}

/// The pure, inspectable description of a `SceneSpec` that the layout views
/// draw.
///
/// Content has already been structurally validated by `ContentValidation`; this
/// model resolves each item to the one thing the scene should show (art or
/// text) and keeps the label available for accessibility. Positional hints are
/// optional in the contract, so missing ones fall back to an even row.
struct SceneModel: Equatable {
    enum Content: Equatable {
        case art(String)
        case text(String)
    }

    struct Node: Identifiable, Equatable {
        let id: String
        let content: Content
        let x: Double
        let y: Double
        let scale: Double
        /// The word carried by a picture item. It is announced by VoiceOver and
        /// never printed, matching the web (a fruit picture shows no caption).
        let accessibilityLabel: String?

        var artKey: String? {
            if case .art(let key) = content { return key }
            return nil
        }

        var text: String? {
            if case .text(let value) = content { return value }
            return nil
        }
    }

    let layout: SceneLayout
    let nodes: [Node]
    /// The whole-scene asset for `image` layouts.
    let imageKey: String?
    /// The accessible name of the whole-scene asset.
    let imageLabel: String?

    init(spec: SceneSpec) {
        layout = spec.layout

        if spec.layout == .image {
            nodes = []
            imageKey = spec.assetKey
            imageLabel = spec.items.compactMap(\.label).first
            return
        }

        imageKey = nil
        imageLabel = nil

        let count = spec.items.count
        nodes = spec.items.enumerated().compactMap { index, item in
            let content: Content
            if let art = item.art, !art.key.isEmpty {
                content = .art(art.key)
            } else if let label = item.label, !label.isEmpty {
                content = .text(label)
            } else {
                return nil
            }

            return Node(
                id: item.id,
                content: content,
                x: item.x ?? (Double(index) + 0.5) / Double(max(count, 1)),
                y: item.y ?? 0.5,
                scale: item.scale ?? 1,
                accessibilityLabel: item.label
            )
        }
    }

    var artNodes: [Node] { nodes.filter { $0.artKey != nil } }
    var textNodes: [Node] { nodes.filter { $0.text != nil } }
    var texts: [String] { textNodes.compactMap(\.text) }

    /// A readable fallback for an art key: `scene.first-sound.moon` → `moon`.
    static func humanizedArtName(_ key: String) -> String {
        let leaf = key.split(separator: ".").last.map(String.init) ?? key
        let words = leaf
            .replacingOccurrences(of: "_", with: " ")
            .replacingOccurrences(of: "-", with: " ")
            .trimmingCharacters(in: .whitespaces)
        return words.isEmpty ? "Picture" : words
    }
}

/// The native scene renderer.
///
/// The view is valid for every layout Task 12 implements; anything else is
/// rejected during init and shows `SceneFailureView`. Call `validate(_:)` from
/// the round router if the failure needs to be surfaced before navigation.
struct SceneView: View {
    let spec: SceneSpec
    private let model: SceneModel
    private let storedValidationError: SceneViewError?

    /// The layouts this task can draw. Task 13 grows this set.
    static let supportedLayouts: Set<SceneLayout> = [
        .fruitGroup,
        .numberRow,
        .numberCard,
        .shapeGroup,
        .itemRow,
        .placeValue,
        .coin,
        .word,
        .wordParts,
        .letterCard,
        .wordPair,
        .wordOrPicture,
        .letterRow,
        .image
    ]

    init(spec: SceneSpec) {
        self.spec = spec
        let model = SceneModel(spec: spec)
        self.model = model

        var sceneError: SceneViewError?
        do {
            try Self.validate(model)
        } catch let caught as SceneViewError {
            sceneError = caught
        } catch {
            sceneError = .unsupportedLayout(spec.layout)
        }
        storedValidationError = sceneError
    }

    /// `nil` when the scene can be rendered. Exposed for tests and the future
    /// round router.
    var validationError: SceneViewError? { storedValidationError }

    var body: some View {
        if let storedValidationError {
            SceneFailureView(error: storedValidationError)
        } else {
            content
        }
    }

    @ViewBuilder
    private var content: some View {
        switch spec.layout {
        case .fruitGroup:
            FruitScene(model: model)
        case .shapeGroup:
            ShapeScene(model: model)
        case .numberRow, .numberCard, .placeValue, .coin:
            NumberScene(model: model)
        case .word, .wordParts, .letterCard, .wordPair, .wordOrPicture, .letterRow:
            WordScene(model: model)
        case .itemRow:
            ItemRowScene(model: model)
        case .image:
            ImageScene(model: model)
        case .pattern, .memoryGrid, .jigsaw, .itemColumn, .path, .clock, .scale:
            SceneFailureView(error: .unsupportedLayout(spec.layout))
        }
    }

    // MARK: - Validation

    static func validate(_ spec: SceneSpec) throws {
        try validate(SceneModel(spec: spec))
    }

    static func validate(_ model: SceneModel) throws {
        guard supportedLayouts.contains(model.layout) else {
            throw SceneViewError.unsupportedLayout(model.layout)
        }

        switch model.layout {
        case .image:
            guard let key = model.imageKey, !key.isEmpty else {
                throw SceneViewError.missingAssetKey(.image)
            }
            guard ArtCatalog.image(for: key) != nil else {
                throw SceneViewError.missingArt(key)
            }
        case .itemRow, .shapeGroup:
            // These two are empty-tolerant: sentence-order and color-shapes
            // show their answers as choice options only (Task 7A/6B ruling).
            break
        default:
            guard !model.nodes.isEmpty else {
                throw SceneViewError.emptyScene(model.layout)
            }
        }

        for node in model.artNodes {
            guard let key = node.artKey, ArtCatalog.image(for: key) != nil else {
                throw SceneViewError.missingArt(node.artKey ?? "")
            }
        }
    }
}

/// A loud, non-crashing failure card for an unsupported or broken scene.
private struct SceneFailureView: View {
    let error: SceneViewError

    var body: some View {
        VStack(spacing: 10) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.system(size: 28, weight: .bold))
            Text("Scene unavailable")
                .font(Theme.font(20, weight: .bold))
            Text(error.localizedDescription)
                .font(Theme.font(14))
                .multilineTextAlignment(.center)
                .minimumScaleFactor(0.7)
        }
        .foregroundStyle(Theme.inkSoft)
        .padding(20)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Scene unavailable. \(error.localizedDescription)")
    }
}

/// Normalised scene coordinates to the rendered canvas.
enum SceneGeometry {
    struct Placement: Identifiable {
        let node: SceneModel.Node
        let point: CGPoint
        let size: CGFloat

        var id: String { node.id }
    }

    static func position(_ node: SceneModel.Node, in size: CGSize) -> CGPoint {
        CGPoint(
            x: clamp(node.x) * size.width,
            y: clamp(node.y) * size.height
        )
    }

    /// Places art nodes at their x/y hints and sizes them from their nearest
    /// neighbour: a counting row gets one slot per item while a pile keeps the
    /// spacing the content supplied.
    static func artPlacements(nodes: [SceneModel.Node], in size: CGSize) -> [Placement] {
        let artNodes = nodes.filter { $0.artKey != nil }
        guard !artNodes.isEmpty, size.width > 0, size.height > 0 else { return [] }

        let points = artNodes.map { position($0, in: size) }
        let minSide = min(size.width, size.height)
        let linear = isLinearRow(points, in: size)

        return artNodes.enumerated().map { index, node in
            let nearest = nearestNeighbourDistance(at: index, in: points)
            let diameter: CGFloat

            if points.count == 1 {
                diameter = minSide * 0.34
            } else if linear {
                diameter = min(max((nearest ?? size.width) * 0.88, minSide * 0.09), minSide * 0.36)
            } else {
                // A pile's x/y hints are the only truthful spacing signal. Cap
                // the frame just under the nearest centre distance instead of
                // forcing a minimum size, so dense counting piles stay legible.
                diameter = min((nearest ?? size.width) * 0.9, minSide * 0.36)
            }

            let scaled = diameter * CGFloat(node.scale)
            let radius = scaled / 2
            let point = CGPoint(
                x: min(max(points[index].x, radius), size.width - radius),
                y: min(max(points[index].y, radius), size.height - radius)
            )
            return Placement(node: node, point: point, size: scaled)
        }
    }

    private static func clamp(_ value: Double) -> CGFloat {
        CGFloat(min(max(value, 0), 1))
    }

    /// A row is a straight line of evenly spaced items spanning the canvas. A
    /// pile, two piles or a random scatter are deliberately not rows.
    private static func isLinearRow(_ points: [CGPoint], in size: CGSize) -> Bool {
        guard points.count > 1 else { return false }

        let ys = points.map(\.y)
        guard let minY = ys.min(), let maxY = ys.max(),
              maxY - minY <= min(size.width, size.height) * 0.04 else {
            return false
        }

        let xs = points.map(\.x).sorted()
        guard let minX = xs.first, let maxX = xs.last,
              maxX - minX >= size.width * 0.4 else {
            return false
        }

        let gaps = zip(xs.dropFirst(), xs).map { $0 - $1 }
        let sortedGaps = gaps.sorted()
        let median = sortedGaps[gaps.count / 2]
        guard median > 0.001 else { return false }
        return gaps.allSatisfy { abs($0 - median) <= median * 0.3 }
    }

    private static func nearestNeighbourDistance(at index: Int, in points: [CGPoint]) -> CGFloat? {
        guard points.count > 1 else { return nil }

        var nearest = CGFloat.greatestFiniteMagnitude
        for (otherIndex, point) in points.enumerated() where otherIndex != index {
            let dx = point.x - points[index].x
            let dy = point.y - points[index].y
            nearest = min(nearest, (dx * dx + dy * dy).squareRoot())
        }
        return nearest.isFinite ? nearest : nil
    }
}

/// A gentle idle float phased per item. Reduce Motion keeps everything still.
struct GentleFloat: ViewModifier {
    var index: Int = 0
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var lifted = false

    func body(content: Content) -> some View {
        content
            .offset(y: lifted && !reduceMotion ? -4 : 0)
            .animation(animation, value: lifted)
            .onAppear { lifted = true }
    }

    private var animation: Animation? {
        guard !reduceMotion else { return nil }
        return .easeInOut(duration: 2.2)
            .repeatForever(autoreverses: true)
            .delay(Double(index % 6) * 0.18)
    }
}
