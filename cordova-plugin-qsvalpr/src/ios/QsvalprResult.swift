import ALPRSDK
import Foundation

/// The JS settings object, the SDK result, and the conversions between them (as on Android).
enum QsvalprResult {
    static func options(_ s: NSDictionary) -> AlprOptions {
        AlprOptions(
            color: bool(s, "color", false),
            makeModel: bool(s, "makeModel", false),
            bodyStyle: bool(s, "bodyStyle", false),
            country: bool(s, "country", false),
            plateScope: bool(s, "inVehicleOnly", false) ? .inVehicle : .any)
    }

    static func thresholds(_ s: NSDictionary) -> AlprThresholds {
        AlprThresholds(score: Float(double(s, "score", 0.5)),
                       minRecognitionScore: double(s, "minRecognitionScore", 0.1))
    }

    static func region(_ s: NSDictionary) -> AlprRegion? {
        guard let r = s["region"] as? NSDictionary else { return nil }
        return AlprRegion(left: Float(double(r, "left", 0)), top: Float(double(r, "top", 0)),
                          right: Float(double(r, "right", 1)), bottom: Float(double(r, "bottom", 1)))
    }

    private static func bool(_ d: NSDictionary, _ key: String, _ fallback: Bool) -> Bool {
        (d[key] as? NSNumber)?.boolValue ?? fallback
    }

    private static func double(_ d: NSDictionary, _ key: String, _ fallback: Double) -> Double {
        (d[key] as? NSNumber)?.doubleValue ?? fallback
    }

    /// The result as the JS side reads it: the same keys as the Android plugin.
    static func map(_ found: AlprResult) -> [String: Any] {
        [
            "width": found.width,
            "height": found.height,
            "processingMs": found.processingMs,
            "vehicles": found.vehicles.map { v -> [String: Any] in
                [
                    "bounds": box(v.bbox),
                    "score": Double(v.score),
                    "color": label(v.color),
                    "makeModel": label(v.makeModel),
                    "bodyStyle": label(v.bodyStyle),
                ]
            },
            "plates": found.plates.map { p -> [String: Any] in
                var m: [String: Any] = [
                    "bounds": box(p.bbox),
                    "score": Double(p.score),
                    "text": p.text,
                    "recognitionScore": p.recognitionScore,
                    "needsReview": p.needsReview,
                    "country": p.country ?? NSNull(),
                    "region": p.region ?? NSNull(),
                ]
                if let mean = p.meanCharScore { m["meanCharScore"] = Double(mean) }
                if let lowest = p.minCharScore { m["minCharScore"] = Double(lowest) }
                if let origin = p.origin { m["originScore"] = Double(origin.score) }
                return m
            },
        ]
    }

    private static func box(_ b: Box) -> [String: Any] {
        ["left": b.left, "top": b.top, "right": b.right, "bottom": b.bottom]
    }

    private static func label(_ c: Classification?) -> Any {
        guard let c else { return NSNull() }
        return [
            "label": c.label,
            "score": Double(c.score),
            "make": c.make ?? NSNull(),
            "model": c.model ?? NSNull(),
        ] as [String: Any]
    }

    /// The error code and message the JS side reads (license, invalid_argument or engine).
    static func errorCode(_ error: Error) -> (String, String) {
        if let e = error as? ALPRError {
            switch e {
            case .license(let message): return ("license", message)
            case .invalidThreshold(let message), .invalidRegion(let message): return ("invalid_argument", message)
            case .invalidImage: return ("invalid_argument", "The image could not be read.")
            case .engineUnavailable(let message), .recognitionFailed(let message): return ("engine", message)
            @unknown default: return ("engine", e.localizedDescription)
            }
        }
        if case QsvalprBridgeError.closed = error { return ("engine", "The engine was closed.") }
        if case QsvalprBridgeError.unreadableImage = error { return ("invalid_argument", "The image could not be read.") }
        return ("engine", error.localizedDescription)
    }
}
