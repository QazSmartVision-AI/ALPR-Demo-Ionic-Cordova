import UIKit

/// Turns the app to landscape while the live camera runs, and back to portrait when it stops (as on Android). The
/// Info.plist allows landscape; the camera asks the window scene for the change.
enum QsvalprOrientation {
    static func setLandscape(_ landscape: Bool) {
        DispatchQueue.main.async {
            guard #available(iOS 16.0, *) else { return }
            let mask: UIInterfaceOrientationMask = landscape ? .landscape : .portrait
            for scene in UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }) {
                scene.requestGeometryUpdate(.iOS(interfaceOrientations: mask)) { _ in }
                for window in scene.windows {
                    window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
                }
            }
        }
    }
}
