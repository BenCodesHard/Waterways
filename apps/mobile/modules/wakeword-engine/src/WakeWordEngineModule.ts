import { requireNativeModule } from 'expo-modules-core';

// It loads the native module object from the JSI or falls back to
// the bridge module (from NativeModulesProxy) if the former isn't available.
export default requireNativeModule('WakeWordEngine');
