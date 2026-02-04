/**
 * Wake Word Engine - JNI Bridge
 *
 * JNI functions that bridge Kotlin code to the C++ wake word engine.
 */

#include <jni.h>
#include <android/log.h>
#include "wakeword_engine.h"

#define LOG_TAG "WakeWordJNI"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, __VA_ARGS__)

extern "C" {

/**
 * Initialize the native wake word engine.
 */
JNIEXPORT jboolean JNICALL
Java_expo_modules_wakewordengine_WakeWordEngineModule_nativeInit(
    JNIEnv *env,
    jobject thiz
) {
    LOGI("Initializing wake word engine");
    bool result = wakeword_init();
    if (result) {
        LOGI("Wake word engine initialized successfully");
    } else {
        LOGE("Failed to initialize wake word engine");
    }
    return result ? JNI_TRUE : JNI_FALSE;
}

/**
 * Process audio samples through the wake word detector.
 */
JNIEXPORT jfloat JNICALL
Java_expo_modules_wakewordengine_WakeWordEngineModule_nativeProcessAudio(
    JNIEnv *env,
    jobject thiz,
    jshortArray samples,
    jint length
) {
    if (samples == nullptr || length <= 0) {
        return 0.0f;
    }

    // Get the audio data from the Java array
    jshort *audio_data = env->GetShortArrayElements(samples, nullptr);
    if (audio_data == nullptr) {
        LOGE("Failed to get audio data from Java array");
        return 0.0f;
    }

    // Process the audio
    float score = wakeword_process_audio(audio_data, static_cast<size_t>(length));

    // Release the Java array
    env->ReleaseShortArrayElements(samples, audio_data, JNI_ABORT);

    return score;
}

/**
 * Get the current detection threshold.
 */
JNIEXPORT jfloat JNICALL
Java_expo_modules_wakewordengine_WakeWordEngineModule_nativeGetThreshold(
    JNIEnv *env,
    jobject thiz
) {
    return wakeword_get_threshold();
}

/**
 * Set the detection threshold.
 */
JNIEXPORT void JNICALL
Java_expo_modules_wakewordengine_WakeWordEngineModule_nativeSetThreshold(
    JNIEnv *env,
    jobject thiz,
    jfloat threshold
) {
    wakeword_set_threshold(threshold);
    LOGI("Detection threshold set to %f", threshold);
}

/**
 * Release resources used by the engine.
 */
JNIEXPORT void JNICALL
Java_expo_modules_wakewordengine_WakeWordEngineModule_nativeRelease(
    JNIEnv *env,
    jobject thiz
) {
    LOGI("Releasing wake word engine");
    wakeword_release();
}

} // extern "C"
