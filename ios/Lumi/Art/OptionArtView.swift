import SwiftUI
import UIKit

/// The visual half of a choice option.
///
/// Picture-only options (the picture rounds in Logic and the word-or-picture
/// game) carry `label: nil`, so this view never prints a spoiling word. The
/// accessibility label is always present: explicit content label first, then
/// the visible label, then a name derived from the art key.
struct OptionArtView: View {
    let option: ChoiceOption

    private var content: OptionArtContent { OptionArtContent(option: option) }

    var body: some View {
        VStack(spacing: 10) {
            if let key = content.artKey {
                if let image = ArtCatalog.image(for: key) {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFit()
                        .frame(maxWidth: 96, maxHeight: 96)
                } else {
                    placeholder
                }
            }

            if let label = content.visibleLabel {
                Text(label)
                    .font(Theme.font(34, weight: .bold))
                    .foregroundStyle(Theme.ink)
                    .minimumScaleFactor(0.5)
                    .lineLimit(1)
            }
        }
        .frame(minWidth: Metrics.tapTarget, minHeight: Metrics.tapTarget)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(content.accessibilityLabel)
    }

    /// A visibly wrong placeholder rather than an empty button when the art
    /// exporter misses a key. The content/art tests fail long before this ships.
    private var placeholder: some View {
        RoundedRectangle(cornerRadius: 12, style: .continuous)
            .stroke(Theme.line, lineWidth: 2)
            .frame(width: 64, height: 64)
            .overlay {
                Image(systemName: "questionmark")
                    .font(Theme.font(24, weight: .bold))
                    .foregroundStyle(Theme.inkSoft)
            }
    }
}

/// The resolved, testable content of an option.
struct OptionArtContent: Equatable {
    let artKey: String?
    let visibleLabel: String?
    let accessibilityLabel: String

    init(option: ChoiceOption) {
        artKey = option.art?.key
        visibleLabel = option.label

        if let label = option.accessibilityLabel,
           !label.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            accessibilityLabel = label
        } else if let label = option.label, !label.isEmpty {
            accessibilityLabel = label
        } else if let key = option.art?.key, !key.isEmpty {
            accessibilityLabel = SceneModel.humanizedArtName(key)
        } else {
            accessibilityLabel = "Picture"
        }
    }
}
