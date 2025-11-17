# Waterways Project - AI Coding Agent Instructions

## Project Overview
Waterways is a React Native mobile app (iOS/Android) with web companion for environmental water quality monitoring. Users record field observations with photos, location data, and voice transcription. Data syncs to Supabase (PostgreSQL) with offline-first SQLite storage on mobile.

## Architecture Fundamentals

### Monorepo Structure (Yarn Workspaces)
- `apps/mobile/` - React Native/Expo mobile app (primary platform)
- `apps/web/` - React Native Web (secondary)
- `packages/shared/` - Cross-platform business logic, types, database schema
- `tests/` - Centralized tests by workspace (mobile/web/shared)

**Critical Pattern**: Shared code is imported with explicit paths:
```typescript
import { ALL_TABLES } from '@waterways/shared/src/database/schema';
import { supabase } from '@waterways/shared/src/supabase/client';
```

### Database Architecture (Dual-Database Strategy)
**Mobile Local (SQLite)**: Offline-first, defined in `packages/shared/src/database/schema.ts`
- Tables: `trips`, `observations`, `observation_media`
- Uses `expo-sqlite` with async API
- Schema applied via `initializeDatabase()` in `apps/mobile/src/database/init.ts`
- Stores Unix timestamps (INTEGER), local file paths (TEXT), no UUIDs

**Cloud Sync (Supabase/PostgreSQL)**: Defined in `supabase/migrations/20241111000000_initial_schema.sql`
- Tables: `users`, `projects`, `trips`, `observations`, `observation_media`, etc.
- Uses PostGIS for geography (GEOGRAPHY(POINT)), UUIDs, TIMESTAMP WITH TIME ZONE
- RLS policies commented out (not yet enabled)
- Types auto-generated to `packages/shared/src/models/database-types.ts`

**Schema Divergence**: Local SQLite is a simplified subset of cloud schema. Local uses text IDs and simpler types; cloud has full relational integrity, PostGIS, and user management.

## Key Development Workflows

### Building and Running
```bash
# Build shared package FIRST before starting apps
npm run build:shared

# Mobile development
npm run mobile              # Expo dev server
npm run mobile -- --android # Direct Android launch
npm run mobile -- --ios     # Direct iOS launch

# Testing
npm test                    # All tests
npm run test:mobile         # Mobile only
npm run type-check          # TypeScript across all workspaces
```

### EAS Build (Expo Application Services)
**Context**: Terminal history shows repeated `eas build` failures. Common issues:
- Gradle dependency conflicts with AndroidX/support libraries
- Manifest merge conflicts
- Build cache corruption requiring `--clear-cache`

**Config**: `apps/mobile/eas.json` defines profiles:
- `development` - Internal distribution with dev client
- `preview` - Internal testing builds
- `production` - Auto-incrementing versioning

**Custom Expo Config Plugins** (fix Android build issues):
- `plugins/withAndroidManifestFix.js` - Adds `tools:replace="android:appComponentFactory"` to prevent manifest merge conflicts
- `plugins/withGradleDependencyFix.js` - Excludes legacy `com.android.support` libraries conflicting with AndroidX

### Database Workflows
**Regenerate Supabase Types**:
```bash
npm run types:generate  # Requires Supabase CLI linked to project
```

**Test Local Schema**:
```bash
cd packages/shared
npm run generate-db     # Creates waterways.db for inspection
```

**Supabase Management**:
```bash
npm run db:migration:new        # Create new migration
npm run db:push                 # Apply local migrations to cloud
npm run db:pull                 # Sync cloud schema to local
```

## Project-Specific Conventions

### Voice Recognition (Wake Word Detection)
**Pattern**: `apps/mobile/src/screens/WakeWordScreen.tsx` demonstrates critical patterns:
- Uses `@react-native-voice/voice` (requires physical device, not Expo Go)
- Implements state machine: idle → listening for "Hey Wade" → recording transcription
- Uses `useRef` to track state outside React render cycle (`isListeningRef`, `isRecordingRef`)
- Auto-restarts listening on speech end/error for continuous wake word detection
- Requires Android permissions: `RECORD_AUDIO` (in `app.json` manifest)
- Requires iOS permissions: `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`

### React Native Configuration
**app.json (Expo Config)**:
- `newArchEnabled: false` - Not using React Native new architecture yet
- `edgeToEdgeEnabled: true` - Modern Android UI (edge-to-edge display)
- Permissions explicitly declared per platform (Android: `permissions` array, iOS: `infoPlist`)

### Code Quality Standards
**ESLint Config** (`eslint.config.js`):
- Flat config format (ESLint 9+)
- No `React` import required in JSX files (`react-in-jsx-scope: off`)
- TypeScript `any` is warning, not error
- Prettier integrated with `endOfLine: auto` for cross-platform compatibility
- Unused vars allowed if prefixed with `_`

## Integration Points

### Expo SDK Dependencies
- `expo-sqlite` (v16) - Local database with async/await API (not legacy callbacks)
- `expo-dev-client` - Custom dev builds (required for native modules like Voice)
- `expo-build-properties` - Gradle/Xcode configuration via app.json

### React Navigation
**Not yet implemented** - Navigation structure is placeholder. When implementing:
- Use React Navigation v6+ (industry standard for React Native)
- Define types for navigation props in shared types
- Follow mobile-first navigation patterns (stack, tabs, drawers)

### External Service Configuration
**Supabase**: Client in `packages/shared/src/supabase/client.ts`
- Reads `SUPABASE_URL` and `SUPABASE_ANON_KEY` from environment
- Typed with generated `Database` type
- Auth configured with `persistSession: true`, `autoRefreshToken: true`

## Common Pitfalls

1. **Forgot to build shared package**: TypeScript errors in apps when shared code changes
   - Solution: `npm run build:shared` before starting dev servers

2. **Android build failures**: Gradle dependency conflicts are common
   - Solution: Use `--clear-cache`, check custom config plugins are applied

3. **SQLite schema mismatch**: Local schema in `schema.ts` doesn't auto-migrate
   - Solution: Manual migration logic needed in `init.ts` for schema updates

4. **Voice recognition not working**: Requires physical device with dev build
   - Solution: Cannot test in Expo Go, must use `eas build --profile development`

5. **Path alias issues**: Importing from `@waterways/shared` without `/src` subfolder
   - Solution: Always use full path: `@waterways/shared/src/...`

## Testing Strategy
- Jest with `jest-expo` preset for mobile
- Tests organized by workspace in `tests/` directory
- Shared logic tested independently in `tests/shared/`
- Example: `tests/shared/schema.test.ts` validates SQLite schema integrity

## When Updating This File
Document architectural decisions that require reading multiple files to understand. Focus on the "why" behind structure, not syntax. Update when patterns change (e.g., navigation implementation, RLS enablement, schema sync strategy).
