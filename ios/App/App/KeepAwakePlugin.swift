import UIKit
import Capacitor

// Keeps the screen on while a game is on the table. A local plugin instead of a community one (see SPEC.md).
@objc(KeepAwakePlugin)
public class KeepAwakePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "KeepAwakePlugin"
    public let jsName = "KeepAwake"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise)
    ]

    @objc func set(_ call: CAPPluginCall) {
        let isOn = call.getBool("on", false)
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = isOn
            call.resolve()
        }
    }
}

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
