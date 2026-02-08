# Quick Start - Common Commands

## 🚀 Build & Deploy Android APK (The Commands You Keep Forgetting)

### 1. Build the APK
```bash
cd apps/mobile/android
.\gradlew.bat assembleDebug
```
**Output:** `app/build/outputs/apk/debug/app-debug.apk`

### 2. Install on Phone
```bash
# Make sure phone is connected via USB with debugging enabled
adb install -r app/build/outputs/apk/debug/app-debug.apk
```
**Note:** The `-r` flag replaces existing installation

### 3. Start Expo Dev Server
```bash
# From project root
cd ..\..\..\
npm run mobile
```

### All in One (PowerShell)
```powershell
# From project root
cd apps/mobile/android; .\gradlew.bat assembleDebug; adb install -r app/build/outputs/apk/debug/app-debug.apk; cd ..\..\..\ ; npm run mobile
```

---

## 📱 Other Common Tasks

### Start Dev Server Only
```bash
npm run mobile              # Normal start
npm run mobile -- --android # Open on Android
npm run mobile -- --clear   # Clear cache
```

### Check Connected Devices
```bash
adb devices
```

### Uninstall App from Phone
```bash
adb uninstall com.waterways.mobile
```

### Clean Build
```bash
cd apps/mobile/android
.\gradlew.bat clean
.\gradlew.bat assembleDebug
```

---

## 🧪 Testing

```bash
npm run test:mobile         # Run mobile tests
npm run test:shared         # Run shared tests
npm run type-check          # Check TypeScript
```

---

## 🔧 Troubleshooting

### Metro bundler stuck?
```bash
npx expo start --clear
```

### Build fails?
```bash
cd apps/mobile/android
.\gradlew.bat clean
```

### Native module errors?
```bash
cd apps/mobile
rm -rf node_modules
npm install
```

### Wake word permission error (RECORD_AUDIO)?
If you see `java.lang.SecurityException: RECORD_AUDIO permission has not been granted`:

1. **The wake word module uses Android's native permission API** - it requests RECORD_AUDIO using `PermissionsAndroid` to ensure proper OS-level permission synchronization before calling native code.
2. **Permission is requested automatically** when the wake word listener starts
3. If the error persists:
   - Uninstall the app: `adb uninstall com.waterways.mobile`
   - Rebuild from scratch: `.\gradlew.bat clean assembleDebug`
   - Reinstall: `adb install -r app/build/outputs/apk/debug/app-debug.apk`
   - Grant permission when prompted on first launch

---

**Full docs:** See `docs/ANDROID_BUILD_GUIDE.md` and `docs/DEVELOPMENT.md`
