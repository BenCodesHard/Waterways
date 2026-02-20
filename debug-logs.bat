@echo off
set ANDROID_HOME=C:\Users\myspa\AppData\Local\Android\Sdk
set PATH=%PATH%;%ANDROID_HOME%\platform-tools

echo Starting crash monitoring...
echo Install and launch your app, then watch for crash logs here:
echo ============================================================

adb logcat | findstr /i "ReactNativeJS AndroidRuntime FATAL ERROR crashed Exception"