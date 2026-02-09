package expo.modules.wakewordengine

import android.Manifest
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Log
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.tensorflow.lite.Interpreter
import java.io.FileInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.MappedByteBuffer
import java.nio.channels.FileChannel
import kotlin.concurrent.thread

/**
 * Expo native module that captures 16 kHz microphone audio on a background
 * thread, computes MFCC features, runs a quantised INT8 TFLite model, and
 * emits an "onWakeWordDetected" event when the "hey wade" label exceeds
 * the confidence threshold.
 */
class WakeWordEngineModule : Module() {

    companion object {
        private const val TAG = "WakeWordEngine"

        // Audio pipeline
        private const val SAMPLE_RATE = 16000
        private const val BUFFER_SIZE_SAMPLES = 16000   // 1 second window
        private const val STRIDE_SAMPLES = 4000         // 250 ms stride

        // Model file shipped in android/src/main/assets
        private const val MODEL_FILE = "tflite_learn_828202_5.tflite"

        // Quantisation parameters (from model_variables.h)
        private const val QUANT_SCALE = 0.00390625f      // 1 / 256
        private const val QUANT_ZERO_POINT = -128

        // Output categories
        private const val LABEL_COUNT = 3
        private const val HEY_WADE_INDEX = 2
        private const val DETECTION_THRESHOLD = 0.6f

        // Model I/O sizes (resolved at runtime from the model tensor)
    }

    // ---- state ---------------------------------------------------------------

    @Volatile private var isListening = false
    private var audioThread: Thread? = null
    private var interpreter: Interpreter? = null
    private var inferenceCount: Long = 0
    private var inputElementCount: Int = 0

    private val rollingBuffer = ShortArray(BUFFER_SIZE_SAMPLES)
    @Volatile private var writePos = 0
    @Volatile private var totalSamplesWritten: Long = 0

    private val mfccExtractor = MfccExtractor()

    // ---- Expo module definition ----------------------------------------------

    override fun definition() = ModuleDefinition {

        Name("WakeWordEngine")

        Events("onWakeWordDetected", "onWakeWordScores", "onWakeWordDebug")

        AsyncFunction("startListening") {
            startListening()
        }

        AsyncFunction("stopListening") {
            stopListening()
        }
    }

    // ---- lifecycle -----------------------------------------------------------

    private fun startListening() {
        if (isListening) return

        val ctx = appContext.reactContext
            ?: throw IllegalStateException("React context is not available")

        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED
        ) {
            throw SecurityException("RECORD_AUDIO permission has not been granted")
        }

        interpreter = Interpreter(loadModelFile())

        // Log model input/output tensor details for debugging
        val interp = interpreter!!
        val inputTensor = interp.getInputTensor(0)
        val outputTensor = interp.getOutputTensor(0)
        inputElementCount = inputTensor.numElements()
        Log.i(TAG, "Model input  → shape=${inputTensor.shape().contentToString()}, dtype=${inputTensor.dataType()}")
        Log.i(TAG, "Model output → shape=${outputTensor.shape().contentToString()}, dtype=${outputTensor.dataType()}")
        Log.i(TAG, "Model output quantization → zeroPoint=${outputTensor.quantizationParams().zeroPoint}, scale=${outputTensor.quantizationParams().scale}")
        Log.i(TAG, "Model input  quantization → zeroPoint=${inputTensor.quantizationParams().zeroPoint}, scale=${inputTensor.quantizationParams().scale}")
        Log.i(TAG, "Model input elements → count=$inputElementCount")
        sendEvent("onWakeWordDebug", mapOf("message" to "startListening: interpreter ready"))

        isListening = true
        writePos = 0
        totalSamplesWritten = 0
        inferenceCount = 0

        audioThread = thread(name = "WakeWordAudioThread", isDaemon = true) {
            captureLoop()
        }

        Log.i(TAG, "Wake-word listening started")
        sendEvent("onWakeWordDebug", mapOf("message" to "startListening: audio thread started"))
    }

    private fun stopListening() {
        if (!isListening) return
        isListening = false

        audioThread?.join(3000)
        audioThread = null

        interpreter?.close()
        interpreter = null

        Log.i(TAG, "Wake-word listening stopped")
    }

    // ---- audio capture -------------------------------------------------------

    private fun captureLoop() {
        val minBuf = AudioRecord.getMinBufferSize(
            SAMPLE_RATE,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        )
        val audioRecord = AudioRecord(
            MediaRecorder.AudioSource.VOICE_RECOGNITION,
            SAMPLE_RATE,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            maxOf(minBuf, STRIDE_SAMPLES * 2)
        )

        try {
            if (audioRecord.state != AudioRecord.STATE_INITIALIZED) {
                Log.e(TAG, "AudioRecord not initialized: state=${audioRecord.state}")
                sendEvent("onWakeWordDebug", mapOf("message" to "AudioRecord not initialized: state=${audioRecord.state}"))
                return
            }

            audioRecord.startRecording()
            sendEvent("onWakeWordDebug", mapOf("message" to "AudioRecord started"))
            val readBuf = ShortArray(STRIDE_SAMPLES)
            var samplesSinceInference = 0

            while (isListening) {
                val read = audioRecord.read(readBuf, 0, readBuf.size)
                if (read <= 0) continue

                synchronized(rollingBuffer) {
                    for (i in 0 until read) {
                        rollingBuffer[writePos] = readBuf[i]
                        writePos = (writePos + 1) % BUFFER_SIZE_SAMPLES
                    }
                    totalSamplesWritten += read
                }

                samplesSinceInference += read

                // Only run inference once we have a full 1-second buffer
                if (totalSamplesWritten >= BUFFER_SIZE_SAMPLES &&
                    samplesSinceInference >= STRIDE_SAMPLES
                ) {
                    samplesSinceInference = 0
                    runInference()
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Audio capture error", e)
            sendEvent("onWakeWordDebug", mapOf("message" to "Audio capture error: ${e.message}"))
        } finally {
            try { audioRecord.stop() } catch (_: Exception) {}
            try { audioRecord.release() } catch (_: Exception) {}
        }
    }

    // ---- inference -----------------------------------------------------------

    private fun runInference() {
        try {
            val interp = interpreter ?: return

            // Snapshot 1 s of audio from the rolling buffer (oldest → newest)
            val audioFloat = FloatArray(BUFFER_SIZE_SAMPLES)
            synchronized(rollingBuffer) {
                val start = writePos   // oldest sample position
                for (i in 0 until BUFFER_SIZE_SAMPLES) {
                    val idx = (start + i) % BUFFER_SIZE_SAMPLES
                    audioFloat[i] = rollingBuffer[idx] / 32768.0f
                }
            }

            // MFCC feature extraction → 637 floats
            val features = mfccExtractor.extract(audioFloat)

            // Read actual quantization params from the model tensors
            val inputQP = interp.getInputTensor(0).quantizationParams()
            val outputQP = interp.getOutputTensor(0).quantizationParams()
            val inputScale = inputQP.scale
            val inputZP = inputQP.zeroPoint
            val outputScale = outputQP.scale
            val outputZP = outputQP.zeroPoint

            // Quantise float features → INT8 using the model's actual input params
            val elementCount = inputElementCount
            if (elementCount <= 0) {
                Log.e(TAG, "Invalid input element count: $elementCount")
                return
            }

            val inputBuffer = ByteBuffer.allocateDirect(elementCount)
                .order(ByteOrder.nativeOrder())
            val maxCopy = minOf(features.size, elementCount)
            for (i in 0 until maxCopy) {
                val v = features[i]
                val q = (v / inputScale + inputZP)
                    .toInt().coerceIn(-128, 127)
                inputBuffer.put(q.toByte())
            }
            // Zero-pad if the model expects more elements than we produced.
            for (i in maxCopy until elementCount) {
                inputBuffer.put(inputZP.toByte())
            }
            inputBuffer.rewind()

            // TFLite inference
            val outputBuffer = ByteBuffer.allocateDirect(LABEL_COUNT)
                .order(ByteOrder.nativeOrder())
            interp.run(inputBuffer, outputBuffer)
            outputBuffer.rewind()

            // Read raw INT8 bytes
            val rawBytes = ByteArray(LABEL_COUNT)
            outputBuffer.get(rawBytes)

            // De-quantise output scores using actual model params
            val scores = FloatArray(LABEL_COUNT) { i ->
                (rawBytes[i].toInt() - outputZP) * outputScale
            }

            Log.d(TAG, "raw_bytes=[%d, %d, %d]  scores  noise=%.4f  unknown=%.4f  hey_wade=%.4f".format(
                rawBytes[0].toInt(), rawBytes[1].toInt(), rawBytes[2].toInt(),
                scores[0], scores[1], scores[2]
            ))

            inferenceCount += 1
            if (inferenceCount % 4L == 0L) {
                sendEvent("onWakeWordScores", mapOf(
                    "noise" to scores[0].toDouble(),
                    "unknown" to scores[1].toDouble(),
                    "heyWade" to scores[2].toDouble()
                ))
            }

            if (scores[HEY_WADE_INDEX] > DETECTION_THRESHOLD) {
                sendEvent("onWakeWordDetected", mapOf(
                    "confidence" to scores[HEY_WADE_INDEX].toDouble()
                ))
            }
        } catch (e: Exception) {
            Log.e(TAG, "Inference error", e)
            sendEvent("onWakeWordDebug", mapOf("message" to "Inference error: ${e.message}"))
        }
    }

    // ---- helpers -------------------------------------------------------------

    private fun loadModelFile(): MappedByteBuffer {
        val ctx = appContext.reactContext
            ?: throw IllegalStateException("React context is not available")
        val afd = ctx.assets.openFd(MODEL_FILE)
        return FileInputStream(afd.fileDescriptor).channel.map(
            FileChannel.MapMode.READ_ONLY,
            afd.startOffset,
            afd.declaredLength
        )
    }
}
