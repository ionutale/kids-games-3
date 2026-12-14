import SwiftUI

/// The grown-ups settings screen: language, sound, restore, progress reset,
/// the two external links and the build version.
///
/// The screen is only reachable through `ParentalGateView` (the cover in
/// `RootView` starts on the gate while `AppModel.settingsPassed` is false).
/// Nothing here is priced or purchases anything: restore asks StoreKit for an
/// existing entitlement, and the two links open the public pages.
struct SettingsView: View {
    let app: AppModel
    let onClose: () -> Void

    @State private var model: SettingsModel
    @State private var showsResetConfirmation = false

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    init(app: AppModel, model: SettingsModel? = nil, onClose: @escaping () -> Void) {
        self.app = app
        _model = State(initialValue: model ?? SettingsModel(app: app))
        self.onClose = onClose
    }

    private var isRegular: Bool {
        horizontalSizeClass == .regular
    }

    /// Read through the app so a language reload (which replaces the pack) is
    /// observed here and re-renders every string, including the title.
    private var strings: UIStrings {
        app.strings ?? UIStrings(values: [:])
    }

    var body: some View {
        ZStack {
            CreamBackground()
                .ignoresSafeArea()

            ScrollView {
                VStack(alignment: .leading, spacing: isRegular ? 22 : 18) {
                    header

                    languageSection
                    soundSection
                    restoreSection
                    resetSection
                    linksSection
                    versionRow
                }
                .padding(.horizontal, isRegular ? 40 : 20)
                .padding(.top, 12)
                .padding(.bottom, 40)
                .frame(maxWidth: isRegular ? 760 : 620)
                .frame(maxWidth: .infinity)
            }
            .scrollBounceBehavior(.basedOnSize)
        }
        .alert(strings["resetProgress"], isPresented: $showsResetConfirmation) {
            Button(strings["reset"], role: .destructive) {
                model.resetProgress()
            }
            .accessibilityIdentifier("settings.reset.confirm")

            Button(strings["cancel"], role: .cancel) {}
        } message: {
            Text(strings["resetProgressMessage"])
        }
    }

    // MARK: - Header

    private var header: some View {
        HStack(alignment: .center, spacing: 14) {
            Text(strings["grownUpsTitle"])
                .font(Theme.font(isRegular ? 40 : 32, weight: .heavy))
                .foregroundStyle(Theme.ink)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("settings.title")
                .accessibilityAddTraits(.isHeader)

            Spacer(minLength: 8)

            Button(action: onClose) {
                Image(systemName: "xmark")
                    .font(.system(size: 22, weight: .bold))
                    .foregroundStyle(Theme.inkSoft)
                    .frame(width: Metrics.tapTarget, height: Metrics.tapTarget)
                    .background {
                        Circle().fill(Theme.card)
                    }
                    .overlay {
                        Circle().stroke(Theme.line, lineWidth: 2)
                    }
                    .contentShape(Circle())
            }
            .buttonStyle(CardPressStyle())
            .accessibilityIdentifier("settings.close")
            .accessibilityLabel(strings["paywallClose"])
        }
        .padding(.bottom, 4)
    }

    // MARK: - Language

    private var languageSection: some View {
        settingsSection(title: strings["language"]) {
            VStack(spacing: 0) {
                ForEach(Array(model.languageOptions.enumerated()), id: \.element.id) { index, option in
                    if index > 0 {
                        Divider().overlay(Theme.line)
                    }
                    languageRow(option)
                }
            }
            .settingsCard()
        }
    }

    private func languageRow(_ option: SettingsModel.LanguageOption) -> some View {
        let isSelected = model.currentLanguage == option.code

        return Button {
            model.setLanguage(option.code)
        } label: {
            HStack(spacing: 12) {
                Text(option.title)
                    .font(Theme.font(21, weight: .semibold))
                    .foregroundStyle(Theme.ink)

                Spacer(minLength: 8)

                if isSelected {
                    Image(systemName: "checkmark.circle.fill")
                        .font(.system(size: 24, weight: .bold))
                        .foregroundStyle(Theme.leaf)
                }
            }
            .padding(.horizontal, 18)
            .frame(minHeight: Metrics.tapTarget)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("settings.language.\(option.identifier)")
        .accessibilityLabel(option.title)
        .accessibilityValue(isSelected ? "selected" : "")
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    // MARK: - Sound

    private var soundSection: some View {
        settingsSection(title: strings["sound"]) {
            Toggle(isOn: Binding(
                get: { model.isMuted },
                set: { muted in
                    model.setMuted(muted)
                    AudioEngine.shared.setMuted(muted)
                }
            )) {
                Text(strings["sound"])
                    .font(Theme.font(21, weight: .semibold))
                    .foregroundStyle(Theme.ink)
            }
            .tint(Theme.leaf)
            .padding(.horizontal, 18)
            .frame(minHeight: Metrics.tapTarget)
            .accessibilityIdentifier("settings.mute")
            .accessibilityLabel(strings["sound"])
            .settingsCard()
        }
    }

    // MARK: - Restore

    private var restoreSection: some View {
        settingsSection(title: strings["paywallRestore"]) {
            VStack(alignment: .leading, spacing: 10) {
                Button {
                    Task { await model.restore() }
                } label: {
                    HStack(spacing: 12) {
                        Image(systemName: "arrow.clockwise")
                            .font(.system(size: 20, weight: .bold))
                            .foregroundStyle(Theme.sky)

                        Text(model.restoreState == .restoring
                            ? strings["paywallRestoring"]
                            : strings["paywallRestore"])
                            .font(Theme.font(21, weight: .semibold))
                            .foregroundStyle(Theme.ink)

                        Spacer(minLength: 8)
                    }
                    .padding(.horizontal, 18)
                    .frame(minHeight: Metrics.tapTarget)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .disabled(model.restoreState == .restoring)
                .accessibilityIdentifier("settings.restore")
                .accessibilityLabel(strings["paywallRestore"])

                if let message = restoreMessage {
                    Text(message)
                        .font(Theme.font(16, weight: .medium))
                        .foregroundStyle(restoreStateColor)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.horizontal, 18)
                        .padding(.bottom, 8)
                        .accessibilityIdentifier("settings.restore.message")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .settingsCard()
        }
    }

    private var restoreMessage: String? {
        switch model.restoreState {
        case .idle:
            return nil
        case .restoring:
            return strings["paywallRestoring"]
        case .success:
            return strings["paywallRestoreSuccess"]
        case .empty:
            return strings["paywallRestoreEmpty"]
        case .failed:
            return strings["paywallPurchaseFailed"]
        }
    }

    private var restoreStateColor: Color {
        model.restoreState == .success ? Theme.leaf : Theme.inkSoft
    }

    // MARK: - Reset

    private var resetSection: some View {
        Button {
            showsResetConfirmation = true
        } label: {
            HStack(spacing: 12) {
                Image(systemName: "trash")
                    .font(.system(size: 20, weight: .bold))
                    .foregroundStyle(Theme.coralDeep)

                Text(strings["resetProgress"])
                    .font(Theme.font(21, weight: .semibold))
                    .foregroundStyle(Theme.coralDeep)

                Spacer(minLength: 8)
            }
            .padding(.horizontal, 18)
            .frame(minHeight: Metrics.tapTarget)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("settings.reset")
        .accessibilityLabel(strings["resetProgress"])
        .settingsCard()
    }

    // MARK: - Links

    private var linksSection: some View {
        HStack(spacing: 12) {
            linkButton(
                title: strings["paywallPrivacy"],
                symbol: "hand.raised.fill",
                identifier: "settings.privacy",
                action: model.openPrivacy
            )
            linkButton(
                title: strings["paywallSupport"],
                symbol: "questionmark.bubble.fill",
                identifier: "settings.support",
                action: model.openSupport
            )
        }
    }

    private func linkButton(
        title: String,
        symbol: String,
        identifier: String,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Image(systemName: symbol)
                    .font(.system(size: 19, weight: .bold))
                    .foregroundStyle(Theme.sky)

                Text(title)
                    .font(Theme.font(19, weight: .semibold))
                    .foregroundStyle(Theme.sky)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)

                Spacer(minLength: 0)
            }
            .padding(.horizontal, 16)
            .frame(maxWidth: .infinity)
            .frame(minHeight: Metrics.tapTarget)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier(identifier)
        .accessibilityLabel(title)
        .settingsCard()
    }

    // MARK: - Version

    private var versionRow: some View {
        HStack(spacing: 10) {
            Text(strings["version"])
                .font(Theme.font(17, weight: .semibold))
                .foregroundStyle(Theme.inkSoft)

            Spacer(minLength: 8)

            Text(model.version)
                .font(Theme.font(17, weight: .medium))
                .monospacedDigit()
                .foregroundStyle(Theme.inkSoft)
                .accessibilityIdentifier("settings.version")
        }
        .padding(.horizontal, 18)
        .frame(minHeight: 52)
        .padding(.top, 4)
    }

    // MARK: - Shared

    private func settingsSection(
        title: String,
        @ViewBuilder content: () -> some View
    ) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(Theme.font(18, weight: .heavy))
                .foregroundStyle(Theme.inkSoft)
                .padding(.leading, 4)
                .accessibilityAddTraits(.isHeader)

            content()
        }
    }
}

/// The warm card shared by the settings sections, rows and link buttons.
private struct SettingsCard: ViewModifier {
    func body(content: Content) -> some View {
        content
            .background {
                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                    .fill(Theme.card)
            }
            .overlay {
                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                    .stroke(Theme.line, lineWidth: 2)
            }
    }
}

private extension View {
    func settingsCard() -> some View {
        modifier(SettingsCard())
    }
}

#if DEBUG
#Preview {
    let model = AppModel()
    model.load()
    return SettingsView(app: model, onClose: {})
}
#endif
