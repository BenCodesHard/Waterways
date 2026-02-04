/**
 * Wake Word Engine - Header
 *
 * Public API for the wake word detection engine.
 */

#ifndef WAKEWORD_ENGINE_H
#define WAKEWORD_ENGINE_H

#include <cstddef>
#include <cstdint>

/**
 * Initialize the wake word detection engine.
 * Must be called before processing audio.
 * @return true if initialization succeeded
 */
bool wakeword_init();

/**
 * Process audio samples through the wake word detector.
 * @param samples Array of 16-bit PCM audio samples
 * @param sample_count Number of samples in the array
 * @return Detection confidence score (0.0 to 1.0)
 */
float wakeword_process_audio(const int16_t* samples, size_t sample_count);

/**
 * Get the current detection threshold.
 * @return Threshold value (0.0 to 1.0)
 */
float wakeword_get_threshold();

/**
 * Set the detection threshold.
 * @param threshold New threshold value (0.0 to 1.0)
 */
void wakeword_set_threshold(float threshold);

/**
 * Release resources used by the engine.
 */
void wakeword_release();

#endif // WAKEWORD_ENGINE_H
