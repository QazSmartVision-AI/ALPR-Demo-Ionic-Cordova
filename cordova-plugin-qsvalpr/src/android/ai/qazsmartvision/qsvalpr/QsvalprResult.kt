package ai.qazsmartvision.qsvalpr

import ai.qazsmartvision.alprsdk.AlprRegion
import ai.qazsmartvision.alprsdk.AlprOptions
import ai.qazsmartvision.alprsdk.AlprResult
import ai.qazsmartvision.alprsdk.AlprThresholds
import ai.qazsmartvision.alprsdk.Box
import ai.qazsmartvision.alprsdk.Classification
import ai.qazsmartvision.alprsdk.PlateScope
import org.json.JSONArray
import org.json.JSONObject

/** The JS settings object, the SDK result, and the conversions between them. */
internal object QsvalprResult {
    fun options(s: JSONObject): AlprOptions = AlprOptions(
        color = s.optBoolean("color", false),
        makeModel = s.optBoolean("makeModel", false),
        bodyStyle = s.optBoolean("bodyStyle", false),
        country = s.optBoolean("country", false),
        plateScope = if (s.optBoolean("inVehicleOnly", false)) PlateScope.IN_VEHICLE else PlateScope.ANY,
    )

    fun thresholds(s: JSONObject): AlprThresholds = AlprThresholds(
        score = s.optDouble("score", 0.5).toFloat(),
        minRecognitionScore = s.optDouble("minRecognitionScore", 0.1),
    )

    fun region(s: JSONObject): AlprRegion? {
        val r = s.optJSONObject("region") ?: return null
        return AlprRegion(
            left = r.optDouble("left", 0.0).toFloat(),
            top = r.optDouble("top", 0.0).toFloat(),
            right = r.optDouble("right", 1.0).toFloat(),
            bottom = r.optDouble("bottom", 1.0).toFloat(),
        )
    }

    fun toJson(found: AlprResult): JSONObject {
        val json = JSONObject()
        json.put("width", found.width)
        json.put("height", found.height)
        json.put("processingMs", found.processingMs)
        val vehicles = JSONArray()
        for (v in found.vehicles) {
            vehicles.put(JSONObject()
                .put("bounds", box(v.bounds))
                .put("score", v.score.toDouble())
                .put("color", label(v.color))
                .put("makeModel", label(v.makeModel))
                .put("bodyStyle", label(v.bodyStyle)))
        }
        json.put("vehicles", vehicles)
        val plates = JSONArray()
        for (p in found.plates) {
            val m = JSONObject()
                .put("bounds", box(p.bounds))
                .put("score", p.score.toDouble())
                .put("text", p.text)
                .put("recognitionScore", p.recognitionScore)
                .put("needsReview", p.needsReview)
                .put("country", p.country ?: JSONObject.NULL)
                .put("region", p.region ?: JSONObject.NULL)
            p.meanCharScore?.let { m.put("meanCharScore", it.toDouble()) }
            p.minCharScore?.let { m.put("minCharScore", it.toDouble()) }
            p.origin?.let { m.put("originScore", it.score.toDouble()) }
            plates.put(m)
        }
        json.put("plates", plates)
        return json
    }

    private fun box(b: Box): JSONObject = JSONObject()
        .put("left", b.left).put("top", b.top).put("right", b.right).put("bottom", b.bottom)

    private fun label(c: Classification?): Any {
        if (c == null) return JSONObject.NULL
        return JSONObject()
            .put("label", c.label)
            .put("score", c.score.toDouble())
            .put("make", c.make ?: JSONObject.NULL)
            .put("model", c.model ?: JSONObject.NULL)
    }
}
