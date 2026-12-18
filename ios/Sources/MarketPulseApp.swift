import SwiftUI

@main
struct MarketPulseApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .preferredColorScheme(.dark)
        }
    }
}

struct ContentView: View {
    var body: some View {
        ZStack {
            Color(red: 2.0 / 255.0, green: 6.0 / 255.0, blue: 23.0 / 255.0)
                .ignoresSafeArea()
            MarketWebView()
                .ignoresSafeArea(edges: .bottom)
        }
    }
}
