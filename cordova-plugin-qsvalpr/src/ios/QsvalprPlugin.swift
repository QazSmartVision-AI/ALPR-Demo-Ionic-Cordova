import ALPRSDK
import Cordova
import Foundation
import UIKit

/// The engines by handle, as on Android. Calls run on one serial queue.
final class QsvalprEngines {
    static let shared = QsvalprEngines()
    private var engines: [Int: ALPR] = [:]
    private var nextHandle = 1
    private let lock = NSLock()

    func add(_ alpr: ALPR) -> Int {
        lock.lock(); defer { lock.unlock() }
        let handle = nextHandle
        nextHandle += 1
        engines[handle] = alpr
        return handle
    }

    func get(_ handle: Int) -> ALPR? {
        lock.lock(); defer { lock.unlock() }
        return engines[handle]
    }

    func remove(_ handle: Int) {
        lock.lock(); defer { lock.unlock() }
        engines.removeValue(forKey: handle)
    }

    func closeAll() {
        lock.lock(); defer { lock.unlock() }
        engines.removeAll()
    }
}

/// Cordova bridge to the ALPR SDK. Actions match the Android plugin: create, close, recognize (a photo, base64),
/// startCamera and stopCamera (the live camera; results arrive through a kept callback).
@objc(QsvalprPlugin)
public class QsvalprPlugin: CDVPlugin {
    private let queue = DispatchQueue(label: "qsvalpr.engine", qos: .userInitiated)
    private var camera: QsvalprCamera?
    private var cameraCommand: CDVInvokedUrlCommand?

    @objc(create:)
    func create(_ command: CDVInvokedUrlCommand) {
        let license = command.argument(at: 0) as? String ?? ""
        let threads = (command.argument(at: 1) as? NSNumber)?.intValue ?? 4
        queue.async {
            do {
                let alpr = try ALPR(threads: max(1, threads), license: license)
                self.succeed(command, QsvalprEngines.shared.add(alpr))
            } catch {
                self.fail(command, error)
            }
        }
    }

    @objc(close:)
    func close(_ command: CDVInvokedUrlCommand) {
        let handle = (command.argument(at: 0) as? NSNumber)?.intValue ?? 0
        queue.async {
            QsvalprEngines.shared.remove(handle)
            self.succeed(command, nil)
        }
    }

    @objc(recognize:)
    func recognize(_ command: CDVInvokedUrlCommand) {
        let handle = (command.argument(at: 0) as? NSNumber)?.intValue ?? 0
        let base64 = command.argument(at: 1) as? String ?? ""
        let settings = command.argument(at: 2) as? NSDictionary ?? [:]
        queue.async {
            do {
                guard let alpr = QsvalprEngines.shared.get(handle) else {
                    throw QsvalprBridgeError.closed
                }
                guard let data = Data(base64Encoded: base64, options: .ignoreUnknownCharacters),
                      let image = UIImage(data: data) else {
                    throw QsvalprBridgeError.unreadableImage
                }
                let found = try alpr.recognize(image,
                                               options: QsvalprResult.options(settings),
                                               thresholds: QsvalprResult.thresholds(settings),
                                               region: QsvalprResult.region(settings))
                self.succeed(command, QsvalprResult.map(found))
            } catch {
                self.fail(command, error)
            }
        }
    }

    @objc(startCamera:)
    func startCamera(_ command: CDVInvokedUrlCommand) {
        let handle = (command.argument(at: 0) as? NSNumber)?.intValue ?? 0
        let settings = command.argument(at: 1) as? NSDictionary ?? [:]
        guard let alpr = QsvalprEngines.shared.get(handle) else {
            send(command, status: CDVCommandStatus_ERROR, message: ["code": "invalid_argument", "message": "The engine was closed."], keep: false)
            return
        }
        camera?.stop()
        cameraCommand = command
        let live = QsvalprCamera(
            webView: webView,
            alpr: alpr,
            settings: settings,
            onResult: { [weak self] map in self?.send(command, status: CDVCommandStatus_OK, message: map, keep: true) },
            onError: { [weak self] message in
                self?.send(command, status: CDVCommandStatus_ERROR, message: ["code": "engine", "message": message], keep: true)
            })
        camera = live
        QsvalprOrientation.setLandscape(true)
        live.start()
        // The camera keeps sending results through this callback until stopCamera.
        let waiting = CDVPluginResult(status: CDVCommandStatus_NO_RESULT)
        waiting.keepCallback = NSNumber(value: true)
        commandDelegate.send(waiting, callbackId: command.callbackId)
    }

    @objc(stopCamera:)
    func stopCamera(_ command: CDVInvokedUrlCommand) {
        camera?.stop()
        camera = nil
        QsvalprOrientation.setLandscape(false)
        if let live = cameraCommand {
            send(live, status: CDVCommandStatus_NO_RESULT, message: nil, keep: false)
            cameraCommand = nil
        }
        succeed(command, nil)
    }

    override public func onAppTerminate() {
        camera?.stop()
        camera = nil
        QsvalprOrientation.setLandscape(false)
        QsvalprEngines.shared.closeAll()
    }

    // MARK: - Replies

    private func succeed(_ command: CDVInvokedUrlCommand, _ value: Any?) {
        if let number = value as? Int {
            send(command, status: CDVCommandStatus_OK, message: number, keep: false)
        } else if let map = value as? [AnyHashable: Any] {
            send(command, status: CDVCommandStatus_OK, message: map, keep: false)
        } else {
            send(command, status: CDVCommandStatus_OK, message: nil, keep: false)
        }
    }

    private func fail(_ command: CDVInvokedUrlCommand, _ error: Error) {
        let (code, message) = QsvalprResult.errorCode(error)
        send(command, status: CDVCommandStatus_ERROR, message: ["code": code, "message": message], keep: false)
    }

    private func send(_ command: CDVInvokedUrlCommand, status: CDVCommandStatus, message: Any?, keep: Bool) {
        DispatchQueue.main.async {
            let result: CDVPluginResult
            switch message {
            case let number as Int:
                result = CDVPluginResult(status: status, messageAs: number)
            case let map as [AnyHashable: Any]:
                result = CDVPluginResult(status: status, messageAs: map)
            default:
                result = CDVPluginResult(status: status)
            }
            result.keepCallback = NSNumber(value: keep)
            self.commandDelegate.send(result, callbackId: command.callbackId)
        }
    }
}

/// Errors the bridge reports for a call that cannot run.
enum QsvalprBridgeError: Error {
    case closed
    case unreadableImage
}
