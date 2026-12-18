import UIKit
import Capacitor

// Local plugins are not found by the CLI's plugin scan, so they are registered by hand once the bridge exists.
class AppViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(KeepAwakePlugin())
        // An opaque WKWebView paints white before the page's first frame. Transparent, it shows the launch
        // screen's colour (light or dark) until the page paints the same colour, so the handover has no flash.
        let launchBackground = UIColor(named: "LaunchBackground")
        webView?.isOpaque = false
        webView?.backgroundColor = launchBackground
        webView?.scrollView.backgroundColor = launchBackground
    }
}
