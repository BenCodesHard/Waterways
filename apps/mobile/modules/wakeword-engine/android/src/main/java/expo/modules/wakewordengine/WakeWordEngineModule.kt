package expo.modules.wakewordengine

import android.Manifest
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.Promise
import kotlinx.coroutines.*

/**
 * WakeWordEngineModule - Expo native module for wake word detection
 *
 * This module wraps the Edge Impulse C++ library for on-device
 * wake word detection of "Hey WaDE".
 */
class WakeWordEngineModule : Module() {
    companion object {
        private const val TAG = "WakeWordEngine"
        private const val SAMPLE_RATE = 16000
        private const val CHANNEL_CONFIG = AudioFormat.CHANNEL_IN_MONO
        private const val AUDIO_FORMAT = AudioFormat.ENCODING_PCM_16BIT
        private const val DEFAULT_THRESHOLD = 0.7f

        init {
            // Load the native library containing the Edge Impulse code
            System.loadLibrary("wakeword-engine")
        }
    }

    // Native methods - implemented in C++
    private external fun nativeInit(): Boolean
    private external fun nativeProcessAudio(samples: ShortArray, length: Int): Float
    private external fun nativeGetThreshold(): Float
    private external fun nativeSetThreshold(threshold: Float)
    private external fun nativeRelease()

    // State
    private var isListening = false
    private var audioRecord: AudioRecord? = null
    private var recordingJob: Job? = null
    private var threshold = DEFAULT_THRESHOLD
    private val mainHandler = Handler(Looper.getMainLooper())
    private val coroutineScope = CoroutineScope(Dispatchers.Default + SupervisorJob())

    // Minimum buffer size for AudioRecord
    private val bufferSize: Int by lazy {
        val minSize = AudioRecord.getMinBufferSize(SAMPLE_RATE, CHANNEL_CONFIG, AUDIO_FORMAT)
        // Use at least 2x minimum for smoother processing
        maxOf(minSize * 2, SAMPLE_RATE / 10 * 2) // 100ms buffer
    }

    override fun definition() = ModuleDefinition {
        Name("WakeWordEngine")

        // Events that can be sent to JS
        Events("onWakeWordScore", "onWakeWordDetection", "onWakeWordError")

        // Initialize the native Edge Impulse engine
        OnCreate {
            try {
                val initialized = nativeInit()
                if (!initialized) {
                    android.util.Log.e(TAG, "Failed to initialize native wake word engine")
                }
            } catch (e: Exception) {
                android.util.Log.e(TAG, "Error initializing wake word engine", e)
            }
        }

        // Cleanup on destroy
        OnDestroy {
            stopRecording()
            nativeRelease()
            coroutineScope.cancel()
        }

        // Check if engine is available
        AsyncFunction("isAvailable") { promise: Promise ->
            val context = appContext.reactContext ?: run {
                promise.resolve(false)
                return@AsyncFunction
            }

            // Check for microphone permission
            val hasPermission = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.RECORD_AUDIO
            ) == PackageManager.PERMISSION_GRANTED

            // Check if AudioRecord is available
            val audioAvailable = bufferSize > 0

            promise.resolve(hasPermission && audioAvailable)
        }

        // Start wake word detection
        AsyncFunction("start") { promise: Promise ->
            if (isListening) {
                promise.resolve(null)
                return@AsyncFunction
            }

            val context = appContext.reactContext ?: run {
                sendError("Context not available")
                promise.reject("ERR_CONTEXT", "Application context not available", null)
                return@AsyncFunction
            }

            // Check permission
            if (ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.RECORD_AUDIO
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                sendError("Microphone permission not granted")
                promise.reject("ERR_PERMISSION", "Microphone permission not granted", null)
                return@AsyncFunction
            }

            try {
                startRecording()
                promise.resolve(null)
            } catch (e: Exception) {
                sendError("Failed to start recording: ${e.message}")
                promise.reject("ERR_START", "Failed to start recording", e)
            }
        }

        // Stop wake word detection
        AsyncFunction("stop") { promise: Promise ->
            try {
                stopRecording()
                promise.resolve(null)
            } catch (e: Exception) {
                promise.reject("ERR_STOP", "Failed to stop recording", e)
            }
        }

        // Get detection threshold
        AsyncFunction("getThreshold") { promise: Promise ->
            promise.resolve(threshold.toDouble())
        }

        // Set detection threshold
        AsyncFunction("setThreshold") { newThreshold: Double, promise: Promise ->
            threshold = newThreshold.toFloat().coerceIn(0f, 1f)
            nativeSetThreshold(threshold)
            promise.resolve(null)
        }
    }

    @Suppress("MissingPermission")
    private fun startRecording() {
        try {
            audioRecord = AudioRecord(
                MediaRecorder.AudioSource.MIC,
                SAMPLE_RATE,
                CHANNEL_CONFIG,
                AUDIO_FORMAT,
                bufferSize
            )

            if (audioRecord?.state != AudioRecord.STATE_INITIALIZED) {
                throw IllegalStateException("AudioRecord initialization failed")
            }

            audioRecord?.startRecording()
            isListening = true

            // Start processing audio in a coroutine
            recordingJob = coroutineScope.launch {
                val buffer = ShortArray(bufferSize / 2)

                while (isActive && isListening) {
                    val readCount = audioRecord?.read(buffer, 0, buffer.size) ?: -1

                    if (readCount > 0) {
                        // Process through Edge Impulse
                        val score = nativeProcessAudio(buffer, readCount)

                        // Send score event
                        mainHandler.post {
                            sendEvent("onWakeWordScore", mapOf("score" to score.toDouble()))
                        }

                        // Check for detection
                        if (score >= threshold) {
                            mainHandler.post {
                                sendEvent("onWakeWordDetection", mapOf(
                                    "timestamp" to System.currentTimeMillis(),
                                    "score" to score.toDouble()
                                ))
                            }

                            // Brief pause after detection to avoid multiple triggers
                            delay(2000)
                        }
                    }

                    // Small delay to prevent tight loop
                    delay(10)
                }
            }
        } catch (e: Exception) {
            android.util.Log.e(TAG, "Error starting recording", e)
            stopRecording()
            throw e
        }
    }

    private fun stopRecording() {
        isListening = false
        recordingJob?.cancel()
        recordingJob = null

        try {
            audioRecord?.stop()
            audioRecord?.release()
        } catch (e: Exception) {
            android.util.Log.e(TAG, "Error stopping recording", e)
        }
        audioRecord = null
    }

    private fun sendError(message: String) {
        sendEvent("onWakeWordError", mapOf("message" to message))
    }
}
