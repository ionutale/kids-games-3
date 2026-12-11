import SwiftUI

/// The coral pill call to action from the web, with its hard bottom lip.
struct PrimaryButton: View {
    let title: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(Theme.font(22, weight: .heavy))
                .foregroundStyle(.white)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .padding(.horizontal, 32)
                .frame(height: Metrics.tapTarget)
                .background {
                    ZStack {
                        Capsule().fill(Theme.coralDeep)
                        Capsule()
                            .fill(Theme.coral)
                            .padding(.bottom, Metrics.buttonLip)
                    }
                }
                .contentShape(Capsule())
        }
        .buttonStyle(PrimaryButtonStyle())
    }
}

private struct PrimaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .brightness(configuration.isPressed ? -0.04 : 0)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}

#Preview {
    PrimaryButton(title: "Play") {}
        .padding()
        .background(Theme.cream)
}
