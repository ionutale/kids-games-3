import SwiftUI
import UIKit

/// Resolves a game's thumbnail from its own content.
///
/// The first scene or option art key that has a bundled vector asset becomes the
/// card's thumbnail. A game with no exported art (or a stale key) falls back to
/// Lumi's sun rather than showing a blank box.
enum GameArt {
    /// The first art key with a bundled asset, in content order.
    static func image(for game: GameContent) -> UIImage? {
        for key in keys(for: game, limit: 8) {
            if let image = ArtCatalog.image(for: key) {
                return image
            }
        }
        return nil
    }

    /// Up to `limit` distinct art keys for a game, in content order.
    static func keys(for game: GameContent, limit: Int) -> [String] {
        var keys: [String] = []

        func add(_ key: String?) {
            guard keys.count < limit, let key, !key.isEmpty, !keys.contains(key) else { return }
            keys.append(key)
        }

        for level in game.levels {
            for round in level.rounds where keys.count < limit {
                add(round.scene.assetKey)
                for item in round.scene.items {
                    add(item.art?.key)
                }

                switch round.payload {
                case .choice(let payload):
                    for option in payload.options {
                        add(option.art?.key)
                    }
                case .sequence(let payload):
                    for item in payload.items {
                        add(item.art?.key)
                    }
                case .sort(let payload):
                    for item in payload.items {
                        add(item.art?.key)
                    }
                    for bucket in payload.buckets {
                        add(bucket.art?.key)
                    }
                case .memory(let payload):
                    for card in payload.cards {
                        add(card.art?.key)
                    }
                case .jigsaw(let payload):
                    for piece in payload.pieces {
                        add(piece.art?.key)
                    }
                case .spell:
                    break
                }
            }
            if keys.count >= limit { break }
        }

        return keys
    }
}

/// One game on Home or in All games: real art, title, `cleared/10` and a lock
/// badge for paid games.
///
/// The card is a button: tapping it routes through `AppModel.selectGame`, which
/// either pushes the level picker or starts the gate/paywall flow. The lock
/// badge is a separate accessibility element (`home.lock.<id>`) so tests and
/// VoiceOver can name the lock without losing the card's own label.
struct GameCard: View {
    let model: AppModel
    let game: GameContent
    var identifierPrefix: String = "home.game"

    private var strings: UIStrings {
        model.strings ?? UIStrings(values: [:])
    }

    private var cleared: Int {
        model.clearedCount(for: game)
    }

    private var isLocked: Bool {
        !model.isUnlocked(game)
    }

    /// The card's lock badge names its own surface: Home cards keep
    /// `home.lock.<id>`, All games cards get `allGames.lock.<id>`. The prefix's
    /// first component is the surface (`home.game` → `home`).
    private var surfacePrefix: String {
        identifierPrefix.split(separator: ".").first.map(String.init) ?? identifierPrefix
    }

    private var lockIdentifier: String {
        "\(surfacePrefix).lock.\(game.id)"
    }

    /// The `cleared/10` readout as its own accessibility element, so the reset
    /// UI test can read `home.progress.<id>` without depending on localized
    /// card copy. It is invisible and never intercepts a tap.
    private var progressIdentifier: String {
        "\(surfacePrefix).progress.\(game.id)"
    }

    private var progressLabel: String {
        "\(cleared)/\(Progress.maximumLevel)"
    }

    var body: some View {
        ZStack(alignment: .topTrailing) {
            Button {
                model.selectGame(game)
            } label: {
                cardBody
            }
            .buttonStyle(CardPressStyle())
            .accessibilityIdentifier("\(identifierPrefix).\(game.id)")
            .accessibilityLabel(accessibilityLabel)

            if isLocked {
                lockBadge
            }
        }
        .overlay(alignment: .bottomLeading) {
            Text(progressLabel)
                .font(Theme.font(15, weight: .bold))
                .monospacedDigit()
                .foregroundStyle(.clear)
                .padding(.leading, 12)
                .padding(.bottom, 12)
                .allowsHitTesting(false)
                .accessibilityIdentifier(progressIdentifier)
                .accessibilityLabel(progressLabel)
        }
    }

    // MARK: - Card

    private var cardBody: some View {
        VStack(alignment: .leading, spacing: 10) {
            thumbnail

            Text(game.title)
                .font(Theme.font(17, weight: .semibold))
                .foregroundStyle(Theme.ink)
                .lineLimit(2)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)

            HStack(spacing: 6) {
                Text("\(cleared)/\(Progress.maximumLevel)")
                    .font(Theme.font(15, weight: .bold))
                    .monospacedDigit()
                    .foregroundStyle(cleared > 0 ? Theme.leaf : Theme.inkSoft)

                Spacer(minLength: 0)
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background {
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .fill(Theme.card)
        }
        .overlay {
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .stroke(Theme.line, lineWidth: 2)
        }
        .contentShape(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
    }

    private var thumbnail: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Theme.cream.opacity(0.72))

            if let image = GameArt.image(for: game) {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFit()
                    .padding(9)
            } else {
                LumiSun(size: 54)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: 92)
        .accessibilityHidden(true)
    }

    private var lockBadge: some View {
        Image(systemName: "lock.fill")
            .font(.system(size: 14, weight: .bold))
            .foregroundStyle(.white)
            .frame(width: 32, height: 32)
            .background(Circle().fill(Theme.coralDeep))
            .padding(8)
            .allowsHitTesting(false)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(strings["locked"])
            .accessibilityIdentifier(lockIdentifier)
    }

    /// Title, progress and the lock state in one VoiceOver sentence.
    private var accessibilityLabel: String {
        [
            game.title,
            "\(cleared)/\(Progress.maximumLevel)",
            isLocked ? strings["locked"] : strings["play"]
        ]
        .joined(separator: ", ")
    }
}

/// A restrained press response shared by game cards and level tiles.
///
/// Reduce Motion turns the scale and its animation off; the card still responds
/// through the system's own pressed state.
struct CardPressStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.97 : 1)
            .animation(
                reduceMotion ? nil : .easeOut(duration: 0.12),
                value: configuration.isPressed
            )
    }
}

#if DEBUG
#Preview {
    let model = AppModel()
    model.load()
    let game = model.allGames.first { $0.id == "count-fruit" }
    return ZStack {
        CreamBackground()
        if let game {
            GameCard(model: model, game: game)
                .frame(width: 170)
                .padding()
        }
    }
}
#endif
