import SwiftUI

/// The direct one-time-unlock paywall.
///
/// It can only be reached through `ParentalGateView`; `gatePassed` is a second,
/// defensive check so no price, purchase, restore or external link can render if
/// the gate was not passed. The price always comes from StoreKit's
/// `displayPrice`, never from a hardcoded string.
struct PaywallView: View {
    let strings: UIStrings
    let manager: StoreKitManager
    let gatePassed: Bool
    let artKeys: [String]
    let onUnlocked: () -> Void
    let onClose: () -> Void

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.openURL) private var openURL

    @State private var isPurchasing = false
    @State private var isRestoring = false
    @State private var purchaseFailed = false
    @State private var restoreMessage: String?
    @State private var didNotifyUnlock = false

    private static let privacyURL = URL(string: "https://lumi.aiu-media.com/privacy")!
    private static let supportURL = URL(string: "https://lumi.aiu-media.com/support")!

    private var canBuy: Bool {
        manager.product != nil && !isPurchasing && !isRestoring
    }

    var body: some View {
        ZStack {
            CreamBackground()
                .ignoresSafeArea()

            ScrollView {
                Group {
                    if horizontalSizeClass == .regular {
                        HStack(alignment: .top, spacing: 36) {
                            collage
                            details
                        }
                    } else {
                        VStack(spacing: 22) {
                            collage
                            details
                        }
                    }
                }
                .padding(.horizontal, 24)
                .padding(.vertical, 24)
                .frame(maxWidth: 900)
                .frame(maxWidth: .infinity)
            }
            .scrollBounceBehavior(.basedOnSize)
        }
        .onChange(of: manager.entitlement) { _, entitlement in
            // A verified transaction can arrive from the listener (for example
            // a Family Sharing purchase or a StoreKit test purchase) while the
            // paywall is open. This is the only path that catches those, and it
            // also observes in-app purchases and restores; the one-shot guard
            // keeps the owner's unlock callback at exactly one call.
            if entitlement.isFullUnlocked {
                notifyUnlocked()
            } else {
                didNotifyUnlock = false
            }
        }
    }

    // MARK: - Collage

    private var collage: some View {
        let images = Array(artKeys.compactMap { ArtCatalog.image(for: $0) }.prefix(5))

        return ZStack {
            if images.isEmpty {
                LumiSun(size: 140)
            } else {
                ForEach(Array(images.enumerated()), id: \.offset) { index, image in
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFit()
                        .padding(10)
                        .frame(width: 94, height: 94)
                        .background {
                            RoundedRectangle(cornerRadius: 18, style: .continuous)
                                .fill(Theme.card)
                        }
                        .overlay {
                            RoundedRectangle(cornerRadius: 18, style: .continuous)
                                .stroke(Theme.line, lineWidth: 2)
                        }
                        .rotationEffect(.degrees(Double(index) * 5 - 10))
                        .offset(
                            x: CGFloat(index - (images.count - 1) / 2) * 56,
                            y: index.isMultiple(of: 2) ? -18 : 18
                        )
                        .shadow(color: Theme.ink.opacity(0.10), radius: 8, x: 0, y: 5)
                }
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: 230)
        .accessibilityHidden(true)
    }

    // MARK: - Details

    private var details: some View {
        VStack(spacing: 16) {
            Text(strings["paywallTitle"])
                .font(Theme.font(32, weight: .heavy))
                .foregroundStyle(Theme.ink)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("paywall.title")
                .accessibilityAddTraits(.isHeader)

            Text(strings["paywallSubtitle"])
                .font(Theme.font(19, weight: .regular))
                .foregroundStyle(Theme.inkSoft)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)

            features

            if gatePassed {
                purchasePanel
            }

            Button(action: onClose) {
                Text(strings["paywallClose"])
                    .font(Theme.font(19, weight: .semibold))
                    .foregroundStyle(Theme.inkSoft)
                    .frame(minWidth: 132, minHeight: Metrics.tapTarget)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("paywall.close")
        }
        .frame(maxWidth: 540)
    }

    private var features: some View {
        VStack(alignment: .leading, spacing: 10) {
            feature("checkmark.circle.fill", strings["paywallFeature1"])
            feature("checkmark.circle.fill", strings["paywallFeature2"])
            feature("checkmark.circle.fill", strings["paywallFeature3"])
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(18)
        .background {
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .fill(Theme.card)
        }
        .overlay {
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .stroke(Theme.line, lineWidth: 2)
        }
    }

    private func feature(_ symbol: String, _ title: String) -> some View {
        Label {
            Text(title)
                .font(Theme.font(17, weight: .medium))
                .foregroundStyle(Theme.ink)
                .fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: symbol)
                .foregroundStyle(Theme.leaf)
        }
    }

    private var purchasePanel: some View {
        VStack(spacing: 12) {
            price

            Button {
                Task { await buy() }
            } label: {
                actionLabel(strings["paywallBuy"], filled: true)
            }
            .buttonStyle(.plain)
            .disabled(!canBuy)
            .opacity(canBuy ? 1 : 0.55)
            .accessibilityIdentifier("paywall.buy")
            .accessibilityLabel(strings["paywallBuy"])

            if purchaseFailed {
                Text(strings["paywallPurchaseFailed"])
                    .font(Theme.font(15, weight: .medium))
                    .foregroundStyle(Theme.coralDeep)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("paywall.purchaseMessage")
            }

            Button {
                Task { await restore() }
            } label: {
                actionLabel(
                    isRestoring ? strings["paywallRestoring"] : strings["paywallRestore"],
                    filled: false
                )
            }
            .buttonStyle(.plain)
            .disabled(isRestoring || isPurchasing)
            .accessibilityIdentifier("paywall.restore")
            .accessibilityLabel(strings["paywallRestore"])

            if let restoreMessage {
                Text(restoreMessage)
                    .font(Theme.font(15, weight: .medium))
                    .foregroundStyle(Theme.inkSoft)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("paywall.restoreMessage")
            }

            Label {
                Text(strings["paywallFamily"])
                    .font(Theme.font(15, weight: .medium))
                    .foregroundStyle(Theme.inkSoft)
            } icon: {
                Image(systemName: "person.2.fill")
                    .foregroundStyle(Theme.honey)
            }

            links
        }
        .padding(.top, 4)
    }

    @ViewBuilder
    private var price: some View {
        if let displayPrice = manager.displayPrice {
            Text(displayPrice)
                .font(Theme.font(30, weight: .heavy))
                .foregroundStyle(Theme.ink)
                .accessibilityIdentifier("paywall.price")
        } else if manager.state == .failed {
            Text(strings["paywallStoreUnavailable"])
                .font(Theme.font(18, weight: .semibold))
                .foregroundStyle(Theme.coralDeep)
                .multilineTextAlignment(.center)
                .accessibilityIdentifier("paywall.storeUnavailable")
        } else {
            Text(strings["paywallLoading"])
                .font(Theme.font(18, weight: .medium))
                .foregroundStyle(Theme.inkSoft)
                .accessibilityIdentifier("paywall.price")
        }
    }

    private var links: some View {
        HStack(spacing: 24) {
            Button {
                openURL(Self.privacyURL)
            } label: {
                linkLabel(strings["paywallPrivacy"])
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("paywall.privacy")

            Button {
                openURL(Self.supportURL)
            } label: {
                linkLabel(strings["paywallSupport"])
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("paywall.support")
        }
        .padding(.top, 4)
    }

    private func linkLabel(_ title: String) -> some View {
        Text(title)
            .font(Theme.font(16, weight: .semibold))
            .foregroundStyle(Theme.sky)
            .underline()
            .frame(minHeight: Metrics.tapTarget)
            .contentShape(Rectangle())
    }

    private func actionLabel(_ title: String, filled: Bool) -> some View {
        Text(title)
            .font(Theme.font(22, weight: .heavy))
            .foregroundStyle(filled ? .white : Theme.coralDeep)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .frame(maxWidth: .infinity)
            .frame(height: Metrics.tapTarget)
            .background {
                ZStack {
                    Capsule()
                        .fill(filled ? Theme.coralDeep : Theme.card)
                    Capsule()
                        .fill(filled ? Theme.coral : Theme.card)
                        .padding(.bottom, filled ? Metrics.buttonLip : 0)
                }
            }
            .overlay {
                if !filled {
                    Capsule().stroke(Theme.line, lineWidth: 2)
                }
            }
            .contentShape(Capsule())
    }

    // MARK: - Store actions

    /// Delivers the owner's unlock signal exactly once per unlocked session.
    ///
    /// `onChange` observes external/Family Sharing purchases; `buy()` and
    /// `restore()` can also observe the same full entitlement immediately after
    /// their await. The one-shot guard makes the callback cardinality stable no
    /// matter which path sees the entitlement first (or whether the owner
    /// dismisses the paywall synchronously).
    private func notifyUnlocked() {
        guard manager.entitlement.isFullUnlocked, !didNotifyUnlock else { return }
        didNotifyUnlock = true
        onUnlocked()
    }

    private func buy() async {
        guard canBuy else { return }

        isPurchasing = true
        purchaseFailed = false
        await manager.purchase()
        isPurchasing = false

        if manager.entitlement.isFullUnlocked {
            notifyUnlocked()
        } else if manager.state == .failed {
            purchaseFailed = true
        }
    }

    private func restore() async {
        guard !isRestoring else { return }

        isRestoring = true
        restoreMessage = nil
        await manager.restore()
        isRestoring = false

        if manager.entitlement.isFullUnlocked {
            restoreMessage = strings["paywallRestoreSuccess"]
            notifyUnlocked()
        } else {
            restoreMessage = strings["paywallRestoreEmpty"]
        }
    }
}

#if DEBUG
#Preview {
    PaywallView(
        strings: UIStrings(values: [
            "paywallTitle": "Unlock all 101 games",
            "paywallSubtitle": "One payment. Yours forever.",
            "paywallFeature1": "101 games, 10 levels each",
            "paywallFeature2": "Four languages with voice-over",
            "paywallFeature3": "Offline, no ads, no subscription",
            "paywallBuy": "Buy",
            "paywallRestore": "Restore purchase",
            "paywallRestoring": "Restoring…",
            "paywallRestoreSuccess": "Purchase restored!",
            "paywallRestoreEmpty": "No purchase found on this account.",
            "paywallPurchaseFailed": "The store is unavailable. Please try again.",
            "paywallFamily": "Family Sharing enabled",
            "paywallPrivacy": "Privacy",
            "paywallSupport": "Support",
            "paywallClose": "Close",
            "paywallLoading": "Loading price…",
            "paywallStoreUnavailable": "Store unavailable"
        ]),
        manager: StoreKitManager(),
        gatePassed: true,
        artKeys: [],
        onUnlocked: {},
        onClose: {}
    )
}
#endif
