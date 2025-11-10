# Waterways App - Monorepo

A monorepo for the Waterways application using Yarn workspaces, with shared TypeScript configuration and path aliases.

## Structure

```
waterways-app/
├── apps/
│   ├── mobile/          # Expo (React Native) mobile app
│   └── web/             # Expo web app
├── packages/
│   └── shared/          # Shared TypeScript code
├── package.json         # Root workspace configuration
└── tsconfig.json        # Root TypeScript configuration
```

## TypeScript Path Aliases

The root `tsconfig.json` defines a path alias `@shared/*` that points to `packages/shared/src/*`. All workspace packages extend this configuration, allowing you to import shared code like:

```typescript
import { greeting, config } from '@shared';
```

## Workspace Scripts

### Mobile App
```bash
yarn mobile              # Start Expo dev server
yarn workspace @waterways/mobile android
yarn workspace @waterways/mobile ios
```

### Web App
```bash
yarn web                 # Start Expo web server
yarn workspace @waterways/web build
```

### Shared Package
```bash
yarn build:shared        # Build TypeScript package
yarn workspace @waterways/shared watch
```

### Supabase Type Generation
```bash
yarn types:generate      # Regenerate database types from Supabase
```

## Getting Started

1. **Install dependencies:**
   ```bash
   yarn install
   ```

2. **Configure environment:**
   - Copy `.env.example` to `.env`
   - Add your Supabase credentials (URL and anon key)

3. **Build shared package:**
   ```bash
   yarn build:shared
   ```

4. **Start development:**
   - For mobile: `yarn mobile`
   - For web: `yarn web`

## Environment Variables

The project uses environment variables for Supabase configuration. Required variables:

- `SUPABASE_URL` - Your Supabase project URL
- `SUPABASE_ANON_KEY` - Your Supabase anon/public key

These should be set in the `.env` file at the project root.

## TypeScript Configuration

- **Root**: `tsconfig.json` - Defines base configuration and path aliases
- **Mobile**: `apps/mobile/tsconfig.json` - Extends root + Expo config
- **Web**: `apps/web/tsconfig.json` - Extends root + Expo config
- **Shared**: `packages/shared/tsconfig.json` - Extends root for library compilation

## Adding New Workspaces

1. Create a new directory under `apps/` or `packages/`
2. Add a `package.json` with a scoped name (e.g., `@waterways/new-package`)
3. Create a `tsconfig.json` that extends the root configuration:
   ```json
   {
     "extends": "../../tsconfig.json",
     "compilerOptions": {
       // package-specific options
     }
   }
   ```

## Using Shared Code

1. Import from the shared package using the alias:
   ```typescript
   import { greeting, supabase } from '@shared';
   import type { Database, Tables } from '@shared';
   
   // Example: Get all observations
   const { data, error } = await supabase
     .from('observations')
     .select('*');
   
   // Example: Typed row
   type Observation = Tables<'observations'>;
   ```

2. The path alias is resolved by TypeScript and bundlers (Metro, Vite) automatically.

## Supabase Integration

The project includes:
- **Type-safe database client** - `packages/shared/src/supabase/client.ts`
- **Generated TypeScript types** - `packages/shared/src/models/database-types.ts`
- **Automatic type regeneration** - Run `yarn types:generate` after schema changes

## Notes

- Both mobile and web apps use Expo for consistent development experience
- Expo provides unified APIs and components that work across platforms
- Shared package contains common utilities and types
- All workspaces use TypeScript with strict mode enabled
