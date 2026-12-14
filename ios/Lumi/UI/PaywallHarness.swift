#if DEBUG
import SwiftUI

/// A temporary DEBUG-only launch surface for the parental gate and paywall.
///
/// Home arrives in Task 19. Until then, `-paywallHarness` launches this screen,
/// which shows one locked game card and the real gate → paywall flow. Task 19
/// replaces this with the real Home and the production locked card.
struct PaywallHarness: View {
    private enum Stage {
        case locked
        case gate
        case paywall
    }

    @State private var stage: Stage = .locked
    @State private var manager = StoreKitManager()
    @State private var pack = PaywallHarness.loadPack()
    @State private var gatePassed = false
    @State private var unlocked = false
    @State private var unlockNotifications = 0

    private var strings: UIStrings {
        pack?.ui ?? UIStrings(values: [:])
    }

    private var artKeys: [String] {
        pack.map(PaywallHarness.collageKeys) ?? []
    }

    var body: some View {
        ZStack(alignment: .top) {
            CreamBackground()
                .ignoresSafeArea()

            switch stage {
            case .locked:
                lockedCard
            case .gate:
                ParentalGateView(
                    strings: strings,
                    onPass: {
                        // The gate session flag stays true while the paywall is
                        // open and is reset when it closes.
                        gatePassed = true
                        stage = .paywall
                    },
                    onCancel: {
                        gatePassed = false
                        stage = .locked
                    }
                )
            case .paywall:
                PaywallView(
                    strings: strings,
                    manager: manager,
                    gatePassed: gatePassed,
                    artKeys: artKeys,
                    onUnlocked: {
                        unlockNotifications += 1
                        unlocked = true
                    },
                    onClose: {
                        gatePassed = false
                        unlocked = false
                        unlockNotifications = 0
                        stage = .locked
                    }
                )
            }

            if unlocked {
                HStack(spacing: 8) {
                    Text("Unlocked")
                        .accessibilityIdentifier("harness.unlocked")
                    Text("\(unlockNotifications)")
                        .accessibilityIdentifier("harness.unlockCount")
                }
                .font(Theme.font(18, weight: .heavy))
                .foregroundStyle(.white)
                .padding(.horizontal, 18)
                .frame(height: 44)
                .background(Capsule().fill(Theme.leaf))
                .padding(.top, 8)
            }
        }
        .task {
            await manager.load()
        }
    }

    private var lockedCard: some View {
        Button {
            stage = .gate
        } label: {
            VStack(spacing: 14) {
                Image(systemName: "lock.fill")
                    .font(.system(size: 38, weight: .bold))
                    .foregroundStyle(Theme.coral)

                Text(strings["locked"])
                    .font(Theme.font(24, weight: .heavy))
                    .foregroundStyle(Theme.ink)

                if let game = pack?.games.first(where: \.isFree) {
                    Text(game.title)
                        .font(Theme.font(18, weight: .medium))
                        .foregroundStyle(Theme.inkSoft)
                        .multilineTextAlignment(.center)
                }
            }
            .frame(maxWidth: 380)
            .padding(28)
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
        .buttonStyle(.plain)
        .accessibilityIdentifier("harness.lockedGame")
        .accessibilityLabel(strings["locked"])
        .padding(24)
    }

    /// The device locale when it is one of the four shipped packs, else English.
    private static func loadPack() -> ContentPack? {
        let catalog = ContentCatalog()
        let preferred = Locale.preferredLanguages.first?
            .split(separator: "-")
            .first
            .map { String($0).lowercased() }

        var locales: [String] = []
        if let preferred { locales.append(preferred) }
        locales.append("en")

        for locale in locales {
            if let pack = try? catalog.pack(for: locale) {
                return pack
            }
        }
        return nil
    }

    /// A few real content art keys for the paywall collage.
    private static func collageKeys(from pack: ContentPack) -> [String] {
        var keys: [String] = []
        for game in pack.games {
            for level in game.levels {
                for round in level.rounds {
                    for item in round.scene.items {
                        guard let key = item.art?.key else { continue }
                        if !keys.contains(key) {
                            keys.append(key)
                        }
                        if keys.count == 5 { return keys }
                    }
                }
            }
        }
        return keys
    }
}
#endif
