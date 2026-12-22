import ALPRSDK
import AVFoundation
import Foundation
import UIKit
import WebKit

/// The live camera: the back camera behind the transparent web view, one frame at a time to the SDK. A frame that
/// arrives while another is being read is dropped. The preview covers exactly the web view's area, because the web
/// page maps its boxes to that area.
final class QsvalprCamera: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    private let webView: UIView
    private let alpr: ALPR
    private let settings: NSDictionary
    private let onResult: ([AnyHashable: Any]) -> Void
    private let onError: (String) -> Void

    private let session = AVCaptureSession()
    private let output = AVCaptureVideoDataOutput()
    private let analysisQueue = DispatchQueue(label: "qsvalpr.camera.analysis", qos: .userInitiated)
    private var previewView: UIView?
    private var frameObservation: NSKeyValueObservation?
    private var orientationObserver: NSObjectProtocol?
    private var previewLayer: AVCaptureVideoPreviewLayer?
    private var configured = false
    private var busy = false   // only touched on analysisQueue

    init(webView: UIView, alpr: ALPR, settings: NSDictionary,
         onResult: @escaping ([AnyHashable: Any]) -> Void, onError: @escaping (String) -> Void) {
        self.webView = webView
        self.alpr = alpr
        self.settings = settings
        self.onResult = onResult
        self.onError = onError
    }

    /// Asks for camera permission, then shows the preview and starts analysis. Call on the main queue.
    func start() {
        AVCaptureDevice.requestAccess(for: .video) { granted in
            DispatchQueue.main.async {
                guard granted else {
                    self.onError("Camera permission is needed for the live view.")
                    return
                }
                guard self.configureIfNeeded() else { return }
                self.attachPreview()
                let session = self.session
                DispatchQueue.global(qos: .userInitiated).async { session.startRunning() }
            }
        }
    }

    func stop() {
        if let observer = orientationObserver {
            NotificationCenter.default.removeObserver(observer)
            orientationObserver = nil
        }
        UIDevice.current.endGeneratingDeviceOrientationNotifications()
        frameObservation = nil
        previewView?.removeFromSuperview()
        previewView = nil
        if session.isRunning {
            let session = self.session
            DispatchQueue.global(qos: .userInitiated).async { session.stopRunning() }
        }
        webView.isOpaque = true
        webView.backgroundColor = .white
    }

    private func configureIfNeeded() -> Bool {
        if configured { return true }
        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
              let input = try? AVCaptureDeviceInput(device: device) else {
            onError("The camera is not available on this device.")
            return false
        }
        session.beginConfiguration()
        session.sessionPreset = session.canSetSessionPreset(.hd1280x720) ? .hd1280x720 : .high
        if session.canAddInput(input) { session.addInput(input) }
        output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
        output.alwaysDiscardsLateVideoFrames = true
        output.setSampleBufferDelegate(self, queue: analysisQueue)
        if session.canAddOutput(output) { session.addOutput(output) }
        session.commitConfiguration()
        configured = true
        return true
    }

    /// Puts the preview under the web view and keeps it the same size as the web view.
    private func attachPreview() {
        guard let superview = webView.superview else { return }
        let view = UIView(frame: webView.frame)
        view.backgroundColor = .black
        view.clipsToBounds = true
        let layer = AVCaptureVideoPreviewLayer(session: session)
        layer.videoGravity = .resizeAspectFill
        layer.frame = view.bounds
        previewLayer = layer
        view.layer.addSublayer(layer)
        superview.insertSubview(view, belowSubview: webView)
        previewView = view

        webView.isOpaque = false
        webView.backgroundColor = .clear
        (webView as? WKWebView)?.scrollView.backgroundColor = .clear

        frameObservation = webView.observe(\.frame, options: [.new]) { [weak self] web, _ in
            guard let self, let preview = self.previewView else { return }
            preview.frame = web.frame
            self.previewLayer?.frame = preview.bounds
        }

        UIDevice.current.beginGeneratingDeviceOrientationNotifications()
        applyOrientation()
        orientationObserver = NotificationCenter.default.addObserver(
            forName: UIDevice.orientationDidChangeNotification, object: nil, queue: .main) { [weak self] _ in
            self?.applyOrientation()
        }
    }

    /// Keeps the frames and the preview upright as the device turns.
    private func applyOrientation() {
        let orientation: AVCaptureVideoOrientation
        switch UIDevice.current.orientation {
        case .landscapeLeft: orientation = .landscapeRight
        case .landscapeRight: orientation = .landscapeLeft
        case .portraitUpsideDown: orientation = .portraitUpsideDown
        default: orientation = .portrait
        }
        if let connection = output.connection(with: .video), connection.isVideoOrientationSupported {
            connection.videoOrientation = orientation
        }
        if let connection = previewLayer?.connection, connection.isVideoOrientationSupported {
            connection.videoOrientation = orientation
        }
    }

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer,
                       from connection: AVCaptureConnection) {
        analyze(sampleBuffer)
    }

    /// Runs on analysisQueue.
    private func analyze(_ buffer: CMSampleBuffer) {
        if busy { return }
        busy = true
        defer { busy = false }
        guard let pixels = CMSampleBufferGetImageBuffer(buffer), let image = Self.cgImage(from: pixels) else { return }
        do {
            let found = try alpr.recognize(image,
                                           options: QsvalprResult.options(settings),
                                           thresholds: QsvalprResult.thresholds(settings),
                                           region: QsvalprResult.region(settings))
            let payload = QsvalprResult.map(found) as [AnyHashable: Any]
            DispatchQueue.main.async { self.onResult(payload) }
        } catch {
            let message = QsvalprResult.errorCode(error).1
            DispatchQueue.main.async { self.onError(message) }
        }
    }

    /// The pixel buffer as a CGImage. The connection has already turned the frame upright.
    private static func cgImage(from pixels: CVPixelBuffer) -> CGImage? {
        CVPixelBufferLockBaseAddress(pixels, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(pixels, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(pixels) else { return nil }
        let context = CGContext(
            data: base,
            width: CVPixelBufferGetWidth(pixels),
            height: CVPixelBufferGetHeight(pixels),
            bitsPerComponent: 8,
            bytesPerRow: CVPixelBufferGetBytesPerRow(pixels),
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.noneSkipFirst.rawValue)
        return context?.makeImage()
    }
}
