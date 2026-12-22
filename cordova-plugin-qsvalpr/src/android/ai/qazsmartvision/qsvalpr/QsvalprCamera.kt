package ai.qazsmartvision.qsvalpr

import ai.qazsmartvision.alprsdk.Alpr
import ai.qazsmartvision.alprsdk.YuvFrame
import android.app.Activity
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.util.Size
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import org.json.JSONObject
import java.util.concurrent.Executors

/**
 * The live camera. The CameraX preview sits behind the transparent web view, so the web page can draw the boxes on
 * top. Each YUV frame goes to the SDK one at a time; frames that arrive while one is read are dropped. The activity is
 * turned to landscape while it runs, as in the other demos.
 */
class QsvalprCamera(
    private val activity: Activity,
    private val webView: View,
    private val alpr: Alpr,
    private val settings: JSONObject,
    private val onResult: (JSONObject) -> Unit,
    private val onError: (String) -> Unit,
) : LifecycleOwner {
    private val registry = LifecycleRegistry(this)
    private val analysisExecutor = Executors.newSingleThreadExecutor()
    private var provider: ProcessCameraProvider? = null
    private var preview: PreviewView? = null
    private var savedOrientation: Int? = null

    override val lifecycle: Lifecycle get() = registry

    /** Shows the preview behind the web view and starts analysis. Call on the UI thread. */
    fun start() {
        val view = PreviewView(activity).apply {
            scaleType = PreviewView.ScaleType.FILL_CENTER
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        }
        preview = view
        placeOverWebView(view)
        val parent = webView.parent as ViewGroup
        parent.addView(view, 0)
        webView.addOnLayoutChangeListener(syncListener)
        webView.setBackgroundColor(Color.TRANSPARENT)
        webView.bringToFront()

        if (savedOrientation == null) savedOrientation = activity.requestedOrientation
        activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE

        registry.currentState = Lifecycle.State.RESUMED
        val future = ProcessCameraProvider.getInstance(activity)
        future.addListener({
            provider = future.get()
            bind(view)
        }, ContextCompat.getMainExecutor(activity))
    }

    /**
     * The preview must cover exactly the web view's area: the web page maps its boxes to that area (innerWidth and
     * innerHeight), so a preview that fills the whole window would put the boxes in the wrong place.
     */
    private fun placeOverWebView(view: PreviewView) {
        val webParams = webView.layoutParams as? FrameLayout.LayoutParams ?: return
        view.layoutParams = FrameLayout.LayoutParams(webParams)
    }

    private val syncListener = View.OnLayoutChangeListener { _, _, _, _, _, _, _, _, _ ->
        preview?.let { placeOverWebView(it) }
    }

    private fun bind(view: PreviewView) {
        val cameraProvider = provider ?: return
        cameraProvider.unbindAll()
        val previewUseCase = Preview.Builder().build().also { it.setSurfaceProvider(view.surfaceProvider) }
        val analysis = ImageAnalysis.Builder()
            .setTargetResolution(Size(1280, 720))
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_YUV_420_888)
            .build()
        analysis.setAnalyzer(analysisExecutor) { frame -> analyze(frame) }
        cameraProvider.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, previewUseCase, analysis)
    }

    private fun analyze(frame: ImageProxy) {
        try {
            val result = alpr.recognizeYuv420(
                frame.toYuvFrame(),
                rotation = frame.imageInfo.rotationDegrees,
                options = QsvalprResult.options(settings),
                thresholds = QsvalprResult.thresholds(settings),
                region = QsvalprResult.region(settings),
            )
            onResult(QsvalprResult.toJson(result))
        } catch (e: Exception) {
            onError(e.message ?: e.toString())
        } finally {
            frame.close()
        }
    }

    /** Removes the preview, restores the web view and the orientation. Call on the UI thread. */
    fun stop() {
        registry.currentState = Lifecycle.State.DESTROYED
        provider?.unbindAll()
        webView.removeOnLayoutChangeListener(syncListener)
        preview?.let { (it.parent as? ViewGroup)?.removeView(it) }
        preview = null
        (webView as? android.webkit.WebView)?.setBackgroundColor(Color.WHITE)
        savedOrientation?.let { activity.requestedOrientation = it }
        savedOrientation = null
        analysisExecutor.shutdown()
    }
}

/** The Y, U and V planes of a CameraX frame, with their strides, as the SDK reads them. */
internal fun ImageProxy.toYuvFrame(): YuvFrame {
    fun bytes(plane: ImageProxy.PlaneProxy): ByteArray {
        val buffer = plane.buffer
        buffer.rewind()
        return ByteArray(buffer.remaining()).also { buffer.get(it) }
    }
    val y = planes[0]
    val u = planes[1]
    val v = planes[2]
    return YuvFrame(
        width = width,
        height = height,
        y = bytes(y), yRowStride = y.rowStride,
        u = bytes(u), uRowStride = u.rowStride, uPixelStride = u.pixelStride,
        v = bytes(v), vRowStride = v.rowStride, vPixelStride = v.pixelStride,
    )
}
