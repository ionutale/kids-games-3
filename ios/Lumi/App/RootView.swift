import SwiftUI

struct RootView: View {
    var body: some View {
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
