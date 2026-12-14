import Foundation
import Observation
import UIKit

/// The grown-ups settings screen's model: a thin, testable layer over
/// `AppModel`.
///
/// The app model owns the durable progress, the content pack and the locale.
/// This model only maps them to the screen: the four language choices plus
/// system, the sound toggle, the reset action, the restore outcome, the two
/// external links and the build version.
///
/// Everything side-effecting is injected so unit tests never contact StoreKit,
/// Safari or the real bundle: `restoreAction`, `openURL` and `version`.
@MainActor
@Observable
final class SettingsModel {
    /// The outcome of the last restore attempt. The view maps these to the
    /// pack's `paywallRestore*` copy.
    enum RestoreState: Equatable {
        case idle
        case restoring
        case success
        case empty
        case failed
    }

    /// One language row. `code` is `nil` for the system choice and one of the
    /// four content locales otherwise.
    struct LanguageOption: Identifiable, Equatable {
        let code: String?
        let title: String

        var id: String { identifier }

        /// The UI test and accessibility identifier suffix: `system`, `it`,
        /// `ro`, `en`, `de`.
        var identifier: String { code ?? "system" }
    }

    let app: AppModel

    /// Restores purchases and reports whether the full entitlement is active.
    /// The default delegate asks the app's `StoreKitManager`; tests inject a
    /// closure so no real StoreKit call is made.
    @ObservationIgnored
    private let restoreAction: () async throws -> Bool
    /// Opens one external page. The default is `UIApplication.shared.open`;
    /// tests capture the URLs instead.
    @ObservationIgnored
    private let openURL: (URL) -> Void

    /// The privacy and support pages. They are opened only from this gated
    /// screen; the pages themselves may ship later (Task 27).
    nonisolated static let privacyURL = URL(string: "https://lumi.aiu-media.com/privacy")!
    nonisolated static let supportURL = URL(string: "https://lumi.aiu-media.com/support")!

    /// The build string shown on the version row.
    let version: String

    private(set) var restoreState: RestoreState = .idle

    init(
        app: AppModel,
        restoreAction: (() async throws -> Bool)? = nil,
        openURL: @escaping (URL) -> Void = { UIApplication.shared.open($0) },
        version: String = SettingsModel.defaultVersion()
    ) {
        self.app = app
        self.restoreAction = restoreAction ?? {
            await app.store.restore()
            return app.store.entitlement.isFullUnlocked
        }
        self.openURL = openURL
        self.version = version
    }

    // MARK: - Content

    /// The loaded pack's strings. Reading through the app keeps this observable:
    /// a language reload changes the pack and the screen re-renders.
    var strings: UIStrings {
        app.strings ?? UIStrings(values: [:])
    }

    /// The locale a newly opened game screen would speak.
    var voiceLocale: String {
        app.locale
    }

    // MARK: - Language

    /// System first, then the four shipped languages in their own names.
    var languageOptions: [LanguageOption] {
        [
            LanguageOption(code: nil, title: strings["systemLanguage"]),
            LanguageOption(code: "it", title: "Italiano"),
            LanguageOption(code: "ro", title: "Română"),
            LanguageOption(code: "en", title: "English"),
            LanguageOption(code: "de", title: "Deutsch")
        ]
    }

    /// The persisted override; `nil` means the system language.
    var currentLanguage: String? {
        app.progress.languageOverride
    }

    func setLanguage(_ code: String?) {
        app.setLanguageOverride(code)
    }

    // MARK: - Sound

    var isMuted: Bool {
        app.isMuted
    }

    /// Persists the choice; the view also applies it to `AudioEngine.shared`.
    func setMuted(_ muted: Bool) {
        app.setMuted(muted)
    }

    // MARK: - Progress

    /// Destructive: the view asks for confirmation before calling this.
    func resetProgress() {
        app.resetProgress()
    }

    // MARK: - Restore

    /// Runs the injected restore action and records what the view should say.
    /// A thrown error is a failure; no StoreKit type leaves this method.
    func restore() async {
        guard restoreState != .restoring else { return }

        restoreState = .restoring
        do {
            restoreState = try await restoreAction() ? .success : .empty
        } catch {
            restoreState = .failed
        }
    }

    // MARK: - Links

    func openPrivacy() {
        openURL(Self.privacyURL)
    }

    func openSupport() {
        openURL(Self.supportURL)
    }

    // MARK: - Version

    /// `1.0.0 (1)` from the bundle's short version and build number.
    static func defaultVersion(bundle: Bundle = .main) -> String {
        let short = bundle.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
        let build = bundle.object(forInfoDictionaryKey: "CFBundleVersion") as? String

        switch (short, build) {
        case let (short?, build?) where !short.isEmpty && !build.isEmpty:
            return "\(short) (\(build))"
        case let (short?, _) where !short.isEmpty:
            return short
        case let (_, build?) where !build.isEmpty:
            return build
        default:
            return "1.0 (1)"
        }
    }
}
