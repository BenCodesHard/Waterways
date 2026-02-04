cmake_minimum_required(VERSION 3.22.1)
project(wakeword-engine)

# Set C++ standard
set(CMAKE_CXX_STANDARD 14)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Edge Impulse SDK path - relative to this CMakeLists.txt
set(EI_SDK_PATH "${CMAKE_CURRENT_SOURCE_DIR}/../../../../edge-impulse-model")

# Add Edge Impulse SDK include directories
include_directories(
    ${EI_SDK_PATH}
    ${EI_SDK_PATH}/edge-impulse-sdk
    ${EI_SDK_PATH}/edge-impulse-sdk/classifier
    ${EI_SDK_PATH}/edge-impulse-sdk/dsp
    ${EI_SDK_PATH}/edge-impulse-sdk/porting
    ${EI_SDK_PATH}/edge-impulse-sdk/tensorflow
    ${EI_SDK_PATH}/edge-impulse-sdk/third_party
    ${EI_SDK_PATH}/edge-impulse-sdk/CMSIS/Core/Include
    ${EI_SDK_PATH}/edge-impulse-sdk/CMSIS/DSP/Include
    ${EI_SDK_PATH}/edge-impulse-sdk/CMSIS/NN/Include
    ${EI_SDK_PATH}/model-parameters
    ${EI_SDK_PATH}/tflite-model
)

# Compile definitions for Edge Impulse
add_definitions(
    -DEI_CLASSIFIER_ALLOCATION_STATIC
    -DEI_SENSOR_AQ_STREAM=File
    -DEIDSP_USE_CMSIS_DSP=1
    -DEIDSP_QUANTIZE_FILTERBANK=0
    -DARM_MATH_LOOPUNROLL
    -D__ANDROID__
)

# Collect Edge Impulse source files
file(GLOB_RECURSE EI_SDK_SOURCES
    "${EI_SDK_PATH}/edge-impulse-sdk/dsp/*.cpp"
    "${EI_SDK_PATH}/edge-impulse-sdk/tensorflow/lite/*.cpp"
    "${EI_SDK_PATH}/edge-impulse-sdk/tensorflow/lite/*.c"
    "${EI_SDK_PATH}/edge-impulse-sdk/classifier/*.cpp"
    "${EI_SDK_PATH}/edge-impulse-sdk/porting/android/*.cpp"
    "${EI_SDK_PATH}/tflite-model/*.cpp"
)

# Collect CMSIS sources
file(GLOB_RECURSE CMSIS_SOURCES
    "${EI_SDK_PATH}/edge-impulse-sdk/CMSIS/DSP/Source/*.c"
    "${EI_SDK_PATH}/edge-impulse-sdk/CMSIS/NN/Source/*.c"
)

# Third party sources
file(GLOB_RECURSE THIRD_PARTY_SOURCES
    "${EI_SDK_PATH}/edge-impulse-sdk/third_party/flatbuffers/*.cpp"
    "${EI_SDK_PATH}/edge-impulse-sdk/third_party/gemmlowp/*.cpp"
)

# JNI wrapper source
set(JNI_SOURCES
    ${CMAKE_CURRENT_SOURCE_DIR}/wakeword_jni.cpp
    ${CMAKE_CURRENT_SOURCE_DIR}/wakeword_engine.cpp
)

# Create the shared library
add_library(wakeword-engine SHARED
    ${JNI_SOURCES}
    ${EI_SDK_SOURCES}
    ${CMSIS_SOURCES}
    ${THIRD_PARTY_SOURCES}
)

# Link with Android libraries
find_library(log-lib log)
find_library(android-lib android)

target_link_libraries(wakeword-engine
    ${log-lib}
    ${android-lib}
)

# Compiler flags for optimization
target_compile_options(wakeword-engine PRIVATE
    -O3
    -fexceptions
    -frtti
    -fPIC
    -Wall
    -Wno-sign-compare
    -Wno-unused-parameter
    -Wno-unused-variable
)
