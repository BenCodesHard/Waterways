package expo.modules.wakewordengine

import kotlin.math.*

/**
 * Minimal MFCC feature extractor matching the Edge Impulse configuration:
 *   13 cepstral coefficients, 49 frames → 637 features.
 *
 * Pipeline: pre-emphasis → framing → Hann window → 512-pt FFT →
 *           power spectrum → 32-filter Mel bank → log → DCT-II
 */
class MfccExtractor(
    private val sampleRate: Int = 16000,
    private val numCepstral: Int = 13,
    private val frameLengthSec: Float = 0.025f,   // 25 ms  → 400 samples
    private val frameStrideSec: Float = 0.02f,    // 20 ms  → 320 samples
    private val numFilters: Int = 32,
    private val fftLength: Int = 512,
    private val lowFreq: Int = 80,
    private val highFreq: Int = 8000,             // 0 in EI config → Nyquist
    private val preEmphCoeff: Float = 0.98f
) {
    private val frameLengthSamples = (sampleRate * frameLengthSec).toInt()   // 400
    private val frameStrideSamples = (sampleRate * frameStrideSec).toInt()   // 320
    private val halfFft = fftLength / 2 + 1                                  // 257

    // Pre-computed Hann window
    private val hannWindow = FloatArray(frameLengthSamples) { i ->
        (0.5 * (1.0 - cos(2.0 * PI * i / (frameLengthSamples - 1)))).toFloat()
    }

    // Pre-computed Mel filter-bank  (numFilters × halfFft)
    private val melBank: Array<FloatArray> = buildMelFilterbank()

    // Pre-computed DCT-II matrix  (numCepstral × numFilters)
    private val dctMatrix: Array<FloatArray> = buildDctMatrix()

    // ---------------------------------------------------------- public API

    /**
     * Extract 637 MFCC features from exactly 1 s of 16 kHz mono audio.
     * @param signal  16 000 float samples in [-1, 1] range.
     * @return FloatArray of size 637 (49 frames × 13 coefficients).
     */
    fun extract(signal: FloatArray): FloatArray {
        // 1. Pre-emphasis
        val emph = FloatArray(signal.size)
        emph[0] = signal[0]
        for (i in 1 until signal.size) {
            emph[i] = signal[i] - preEmphCoeff * signal[i - 1]
        }

        val numFrames = ((signal.size - frameLengthSamples) / frameStrideSamples) + 1  // 49
        val result = FloatArray(numFrames * numCepstral)

        val paddedFrame = FloatArray(fftLength)
        val realBuf = FloatArray(fftLength)
        val imagBuf = FloatArray(fftLength)

        for (f in 0 until numFrames) {
            val offset = f * frameStrideSamples

            // 2–3. Frame + Hann window, zero-padded to fftLength
            paddedFrame.fill(0f)
            for (i in 0 until frameLengthSamples) {
                paddedFrame[i] = if (offset + i < emph.size) emph[offset + i] * hannWindow[i] else 0f
            }

            // 4. In-place FFT
            paddedFrame.copyInto(realBuf)
            imagBuf.fill(0f)
            fftInPlace(realBuf, imagBuf)

            // 5. Power spectrum (first halfFft bins)
            val invN = 1.0f / fftLength
            for (k in 0 until halfFft) {
                paddedFrame[k] = (realBuf[k] * realBuf[k] + imagBuf[k] * imagBuf[k]) * invN
            }

            // 6. Mel filter-bank + log
            for (m in 0 until numFilters) {
                var sum = 0.0f
                val filter = melBank[m]
                for (k in 0 until halfFft) {
                    sum += paddedFrame[k] * filter[k]
                }
                // reuse realBuf for log-mel energies
                realBuf[m] = ln(max(sum, 1e-10f))
            }

            // 7. DCT-II → first numCepstral coefficients
            val base = f * numCepstral
            for (c in 0 until numCepstral) {
                var acc = 0.0f
                val row = dctMatrix[c]
                for (m in 0 until numFilters) {
                    acc += realBuf[m] * row[m]
                }
                result[base + c] = acc
            }
        }
        return result
    }

    // ---------------------------------------- Radix-2 Cooley–Tukey FFT (in-place)

    private fun fftInPlace(real: FloatArray, imag: FloatArray) {
        val n = real.size
        // bit-reversal permutation
        var j = 0
        for (i in 0 until n) {
            if (j > i) {
                var t = real[j]; real[j] = real[i]; real[i] = t
                t = imag[j]; imag[j] = imag[i]; imag[i] = t
            }
            var m = n shr 1
            while (m >= 1 && j >= m) { j -= m; m = m shr 1 }
            j += m
        }

        // butterfly stages
        var step = 1
        while (step < n) {
            val halfStep = step
            step = step shl 1
            val angle = -PI / halfStep
            val wR = cos(angle).toFloat()
            val wI = sin(angle).toFloat()

            var k = 0
            while (k < n) {
                var curR = 1.0f
                var curI = 0.0f
                for (m2 in 0 until halfStep) {
                    val idx = k + m2 + halfStep
                    val tR = curR * real[idx] - curI * imag[idx]
                    val tI = curR * imag[idx] + curI * real[idx]
                    real[idx] = real[k + m2] - tR
                    imag[idx] = imag[k + m2] - tI
                    real[k + m2] = real[k + m2] + tR
                    imag[k + m2] = imag[k + m2] + tI
                    val nR = curR * wR - curI * wI
                    curI = curR * wI + curI * wR
                    curR = nR
                }
                k += step
            }
        }
    }

    // ---------------------------------------- Mel filter-bank construction

    private fun hzToMel(hz: Float): Float = 2595.0f * log10(1.0f + hz / 700.0f)
    private fun melToHz(mel: Float): Float = 700.0f * (10.0f.pow(mel / 2595.0f) - 1.0f)

    private fun buildMelFilterbank(): Array<FloatArray> {
        val melLow = hzToMel(lowFreq.toFloat())
        val melHigh = hzToMel(highFreq.toFloat())
        val melPoints = FloatArray(numFilters + 2) { i ->
            melLow + i * (melHigh - melLow) / (numFilters + 1)
        }
        val hzPoints = FloatArray(melPoints.size) { melToHz(melPoints[it]) }
        val binPoints = IntArray(hzPoints.size) { i ->
            ((hzPoints[i] / sampleRate) * fftLength).toInt().coerceIn(0, halfFft - 1)
        }

        return Array(numFilters) { m ->
            val filter = FloatArray(halfFft)
            val left = binPoints[m]
            val center = binPoints[m + 1]
            val right = binPoints[m + 2]
            for (k in left until center) {
                if (center != left) filter[k] = (k - left).toFloat() / (center - left)
            }
            for (k in center until right) {
                if (right != center) filter[k] = (right - k).toFloat() / (right - center)
            }
            filter
        }
    }

    // ---------------------------------------- DCT-II matrix

    private fun buildDctMatrix(): Array<FloatArray> {
        val norm = sqrt(2.0f / numFilters)
        return Array(numCepstral) { c ->
            FloatArray(numFilters) { n ->
                norm * cos(PI.toFloat() * c * (2 * n + 1) / (2 * numFilters))
            }
        }
    }
}
