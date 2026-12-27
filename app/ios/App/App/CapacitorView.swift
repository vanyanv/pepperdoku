import SwiftUI
import Capacitor

struct CapacitorView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> CAPBridgeViewController {
        PepperViewController()
    }

    func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Capacitor's own screen, plus the app's plugin.
class PepperViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PepperPlugin())
        bridge?.registerPluginInstance(AgePlugin())
        bridge?.registerPluginInstance(GameCenterPlugin())
        // A web view is white until its page has drawn. Seen through, it is the launch screen's orange.
        webView?.isOpaque = false
    }
}
