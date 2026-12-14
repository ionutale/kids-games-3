import SwiftUI

struct RootView: View {
    var body: some View {
        #if DEBUG
        // Task 18's temporary UI harness; Task 19 replaces this with Home and
        // the real locked game card.
        if ProcessInfo.processInfo.arguments.contains("-paywallHarness") {
            PaywallHarness()
        } else {
            launchView
        }
        #else
        launchView
        #endif
    }

    private var launchView: some View {
        ZStack {
            CreamBackground()
            VStack(spacing: 20) {
                LumiSun(size: 132)
                Text("Lumi")
                    .font(Theme.font(56, weight: .heavy))
                    .foregroundStyle(Theme.ink)
            }
        }
    }
}

#Preview {
    RootView()
}
