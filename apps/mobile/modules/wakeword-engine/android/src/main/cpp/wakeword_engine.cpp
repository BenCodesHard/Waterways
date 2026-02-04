/**
 * Wake Word Engine - Core Implementation
 *
 * This file contains the core wake word detection logic that wraps
 * the Edge Impulse C++ library.
 */

#include "wakeword_engine.h"
#include <cstring>
#include <cmath>
#include <algorithm>

// Edge Impulse includes - use the header that declares run_classifier
#include "edge-impulse-sdk/classifier/ei_run_classifier.h"
#include "model-parameters/model_metadata.h"

// Audio buffer for accumulating samples
static float audio_buffer[EI_CLASSIFIER_DSP_INPUT_FRAME_SIZE];
static size_t audio_buffer_pos = 0;

// Detection threshold
static float detection_threshold = 0.7f;

// Engine state
static bool is_initialized = false;

/**
 * Callback function for Edge Impulse signal processing
 */
static int get_audio_signal_data(size_t offset, size_t length, float *out_ptr) {
    // Copy audio data from our buffer to the output
    for (size_t i = 0; i < length; i++) {
        if (offset + i < EI_CLASSIFIER_DSP_INPUT_FRAME_SIZE) {
            out_ptr[i] = audio_buffer[offset + i];
        } else {
            out_ptr[i] = 0.0f;
        }
    }
    return 0;
}

bool wakeword_init() {
    if (is_initialized) {
        return true;
    }

    // Initialize the audio buffer
    memset(audio_buffer, 0, sizeof(audio_buffer));
    audio_buffer_pos = 0;

    is_initialized = true;
    return true;
}

float wakeword_process_audio(const int16_t* samples, size_t sample_count) {
    if (!is_initialized) {
        return 0.0f;
    }

    // Convert int16 samples to float and add to buffer
    for (size_t i = 0; i < sample_count; i++) {
        // Normalize to -1.0 to 1.0 range
        float normalized = static_cast<float>(samples[i]) / 32768.0f;
        
        // Add to circular buffer
        audio_buffer[audio_buffer_pos] = normalized;
        audio_buffer_pos = (audio_buffer_pos + 1) % EI_CLASSIFIER_DSP_INPUT_FRAME_SIZE;
    }

    // Only run inference when we have enough samples
    static size_t samples_since_last_inference = 0;
    samples_since_last_inference += sample_count;

    // Run inference every ~100ms (1600 samples at 16kHz)
    if (samples_since_last_inference < 1600) {
        return 0.0f;
    }
    samples_since_last_inference = 0;

    // Create a contiguous buffer for inference (reorder circular buffer)
    float inference_buffer[EI_CLASSIFIER_DSP_INPUT_FRAME_SIZE];
    size_t read_pos = audio_buffer_pos;
    for (size_t i = 0; i < EI_CLASSIFIER_DSP_INPUT_FRAME_SIZE; i++) {
        inference_buffer[i] = audio_buffer[read_pos];
        read_pos = (read_pos + 1) % EI_CLASSIFIER_DSP_INPUT_FRAME_SIZE;
    }

    // Copy to the main buffer for the callback
    memcpy(audio_buffer, inference_buffer, sizeof(audio_buffer));
    audio_buffer_pos = 0;

    // Setup the signal structure
    signal_t signal;
    signal.total_length = EI_CLASSIFIER_DSP_INPUT_FRAME_SIZE;
    signal.get_data = &get_audio_signal_data;

    // Run the classifier
    ei_impulse_result_t result = { 0 };
    EI_IMPULSE_ERROR res = run_classifier(&signal, &result, false);

    if (res != EI_IMPULSE_OK) {
        return 0.0f;
    }

    // Find the "Hey WaDE" classification score
    // The model output structure depends on the Edge Impulse export
    // Typically index 0 is noise, and index 1+ are keywords
    float max_score = 0.0f;
    
    #if EI_CLASSIFIER_LABEL_COUNT > 1
        // Assume the wake word is at index 1 (index 0 is typically "noise" or "unknown")
        // Check the model_variables.h for exact label indices
        for (size_t i = 1; i < EI_CLASSIFIER_LABEL_COUNT; i++) {
            if (result.classification[i].value > max_score) {
                max_score = result.classification[i].value;
            }
        }
    #endif

    return max_score;
}

float wakeword_get_threshold() {
    return detection_threshold;
}

void wakeword_set_threshold(float threshold) {
    detection_threshold = std::max(0.0f, std::min(1.0f, threshold));
}

void wakeword_release() {
    is_initialized = false;
    memset(audio_buffer, 0, sizeof(audio_buffer));
    audio_buffer_pos = 0;
}
