package ai.qazsmartvision.qsvalpr

import ai.qazsmartvision.alprsdk.Alpr
import ai.qazsmartvision.alprsdk.AlprLicenseException
import android.Manifest
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.util.Base64
import org.apache.cordova.CallbackContext
import org.apache.cordova.CordovaPlugin
import org.apache.cordova.PluginResult
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

/**
 * Cordova bridge to the ALPR SDK. Actions: create (returns a handle), close, recognize (a photo, base64),
 * startCamera / stopCamera (the live camera; results arrive through a kept callback). SDK calls run on one
 * background thread.
 */
class QsvalprPlugin : CordovaPlugin() {
    private val worker: ExecutorService = Executors.newSingleThreadExecutor()
    private val engines = ConcurrentHashMap<Int, Alpr>()
    private val nextHandle = AtomicInteger(1)
    private var camera: QsvalprCamera? = null

    /** A live camera start that is waiting for the user's answer to the camera permission. */
    private var pendingCamera: Triple<Alpr, JSONObject, CallbackContext>? = null

    override fun onDestroy() {
        worker.execute {
            engines.values.forEach { it.close() }
            engines.clear()
        }
        cordova.activity.runOnUiThread {
            camera?.stop()
            camera = null
        }
        worker.shutdown()
        super.onDestroy()
    }

    override fun execute(action: String, args: JSONArray, callback: CallbackContext): Boolean {
        when (action) {
            "create" -> run(callback) {
                val handle = nextHandle.getAndIncrement()
                engines[handle] = Alpr.create(cordova.activity.applicationContext, args.getString(0), args.optInt(1, 4))
                handle
            }
            "close" -> run(callback) {
                engines.remove(args.getInt(0))?.close()
                null
            }
            "recognize" -> run(callback) {
                val alpr = engine(args.getInt(0))
                val bytes = Base64.decode(args.getString(1), Base64.DEFAULT)
                val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                    ?: throw IllegalArgumentException("The image could not be read.")
                val settings = args.optJSONObject(2) ?: JSONObject()
                QsvalprResult.toJson(alpr.recognize(bitmap, QsvalprResult.options(settings),
                    QsvalprResult.thresholds(settings), QsvalprResult.region(settings)))
            }
            "startCamera" -> {
                val handle = args.getInt(0)
                val settings = args.optJSONObject(1) ?: JSONObject()
                val engine = engines[handle]
                if (engine == null) {
                    callback.error(error("invalid_argument", "The engine was closed."))
                    return true
                }
                if (!cordova.hasPermission(Manifest.permission.CAMERA)) {
                    // Ask first; the camera starts in onRequestPermissionResult if the user allows it.
                    pendingCamera = Triple(engine, settings, callback)
                    cordova.requestPermission(this, CAMERA_REQUEST, Manifest.permission.CAMERA)
                    return true
                }
                launchCamera(engine, settings, callback)
            }
            "stopCamera" -> {
                pendingCamera = null
                cordova.activity.runOnUiThread {
                    camera?.stop()
                    camera = null
                }
                callback.success()
            }
            else -> return false
        }
        return true
    }

    private fun launchCamera(engine: Alpr, settings: JSONObject, callback: CallbackContext) {
        cordova.activity.runOnUiThread {
            camera?.stop()
            val cam = QsvalprCamera(cordova.activity, webView.view, engine, settings,
                onResult = { json -> send(callback, json) },
                onError = { message -> send(callback, error("engine", message)) })
            camera = cam
            cam.start()
        }
        // The camera keeps sending results through this callback until stopCamera.
        callback.sendPluginResult(PluginResult(PluginResult.Status.NO_RESULT).apply { keepCallback = true })
    }

    override fun onRequestPermissionResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        if (requestCode != CAMERA_REQUEST) return
        val pending = pendingCamera ?: return
        pendingCamera = null
        val (engine, settings, callback) = pending
        if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            launchCamera(engine, settings, callback)
        } else {
            callback.error(error("permission", "Camera permission was denied."))
        }
    }

    private fun engine(handle: Int): Alpr =
        engines[handle] ?: throw IllegalArgumentException("The engine was closed.")

    /** Runs [block] on the worker and resolves the callback with its value, or rejects it with an error object. */
    private fun run(callback: CallbackContext, block: () -> Any?) {
        worker.execute {
            try {
                when (val value = block()) {
                    null -> callback.success()
                    is JSONObject -> callback.success(value)
                    is Int -> callback.success(value)
                    else -> callback.success(value.toString())
                }
            } catch (e: AlprLicenseException) {
                callback.error(error("license", e.message))
            } catch (e: IllegalArgumentException) {
                callback.error(error("invalid_argument", e.message))
            } catch (e: Exception) {
                callback.error(error("engine", e.message))
            }
        }
    }

    private fun send(callback: CallbackContext, value: JSONObject) {
        val result = PluginResult(PluginResult.Status.OK, value)
        result.keepCallback = true
        callback.sendPluginResult(result)
    }

    private fun error(code: String, message: String?): JSONObject =
        JSONObject().put("code", code).put("message", message ?: "")

    companion object {
        private const val CAMERA_REQUEST = 7302
    }
}
