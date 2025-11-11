# Database Schema Management Guide

This guide explains how to set up and manage your database schema using the Supabase CLI.

## Quick Start

### Initial Database Setup

If you have an existing SQL schema to import:

1. **Open the init schema file**
   ```bash
   # Edit the initial migration file
   code supabase/migrations/00000000000001_init_schema.sql
   ```

2. **Paste your complete schema**
   - Open your existing SQL file
   - Copy ALL the contents
   - Paste it into the migration file (between the marked sections)
   - Save the file

3. **Apply the schema locally**
   ```bash
   # Start local Supabase (if not running)
   yarn supabase:start
   
   # Apply all migrations (includes your init schema)
   yarn db:reset
   ```

4. **Verify the schema**
   - Open Supabase Studio: http://localhost:54323
   - Check the "Table Editor" to verify your tables
   - Check the "SQL Editor" to run test queries

## Detailed Workflow

### Option 1: Fresh Database Setup (Recommended)

Use this when you have a complete SQL dump or schema file.

#### Step 1: Prepare Your SQL Schema

Your SQL file should include:
- ✅ Table definitions (`CREATE TABLE`)
- ✅ Indexes (`CREATE INDEX`)
- ✅ Functions (`CREATE FUNCTION`)
- ✅ Triggers (`CREATE TRIGGER`)
- ✅ Row Level Security policies (`CREATE POLICY`)
- ✅ Extensions (`CREATE EXTENSION`)

**Example SQL structure:**
```sql
-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- Tables
CREATE TABLE public.trips (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX trips_user_id_idx ON public.trips(user_id);

-- RLS
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own trips"
  ON public.trips FOR SELECT
  USING (auth.uid() = user_id);
```

#### Step 2: Update the Init Migration

```bash
# Open the init migration file
code supabase/migrations/00000000000001_init_schema.sql
```

**Important locations in the file:**
```sql
-- ============================================================================
-- PASTE YOUR COMPLETE DATABASE SCHEMA BELOW THIS LINE
-- ============================================================================

[PASTE YOUR SQL HERE]

-- ============================================================================
-- END OF SCHEMA - DO NOT EDIT BELOW THIS LINE
-- ============================================================================
```

#### Step 3: Apply to Local Database

```bash
# Method 1: Reset database (clean slate)
supabase db reset

# Method 2: Just apply migrations
supabase db push
```

**What happens:**
1. Database is dropped (if using reset)
2. Database is recreated
3. All migration files are applied in order
4. Seed data is applied (from `supabase/seed.sql`)

#### Step 4: Verify Schema

```bash
# Check migration status
supabase migration list

# Should show:
# ✓ 00000000000001_init_schema.sql (applied)
```

**Verify in Supabase Studio:**
1. Open http://localhost:54323
2. Go to "Table Editor" → Check tables exist
3. Go to "SQL Editor" → Run: `SELECT * FROM information_schema.tables WHERE table_schema = 'public';`

### Option 2: Incremental Schema Updates

Use this for adding new tables or modifying existing schema after initial setup.

#### Step 1: Create New Migration

```bash
yarn db:migration:create add_new_feature
```

This creates: `supabase/migrations/YYYYMMDDHHMMSS_add_new_feature.sql`

#### Step 2: Write Migration SQL

```sql
-- Migration: add_new_feature
-- Created: 2024-01-15

-- Add your changes here
ALTER TABLE public.trips ADD COLUMN description TEXT;

-- Don't forget indexes
CREATE INDEX trips_description_idx ON public.trips USING gin(to_tsvector('english', description));
```

#### Step 3: Apply Migration

```bash
# Apply to local database
yarn db:migrate

# Or
supabase db push
```

#### Step 4: Verify Changes

```bash
# Check migration was applied
supabase migration list

# Should show both:
# ✓ 00000000000001_init_schema.sql (applied)
# ✓ YYYYMMDDHHMMSS_add_new_feature.sql (applied)
```

## Common Scenarios

### Scenario 1: I Have a PostgreSQL Dump

```bash
# Option A: Convert dump to migration
pg_dump your_database > dump.sql

# Copy the schema-only parts to the init migration
# Paste into: supabase/migrations/00000000000001_init_schema.sql

# Apply
supabase db reset
```

### Scenario 2: I'm Starting Fresh

```bash
# 1. Design your schema
# 2. Write SQL in init migration file
# 3. Apply
supabase db reset

# 4. Test with your app
yarn mobile

# 5. If changes needed, create new migration
yarn db:migration:create fix_schema
# Edit and apply
supabase db push
```

### Scenario 3: Team Member Shared New Migration

```bash
# 1. Pull latest code
git pull origin main

# 2. Reset local database to apply all migrations
supabase db reset

# 3. Verify
supabase migration list
```

### Scenario 4: I Made a Mistake in Schema

**If migration NOT applied yet:**
```bash
# Just edit the migration file directly
code supabase/migrations/YYYYMMDDHHMMSS_migration.sql

# Then apply
supabase db push
```

**If migration already applied:**
```bash
# Create a new migration to fix it
yarn db:migration:create fix_previous_migration

# Edit the new migration with corrections
# Then apply
supabase db push
```

**If working locally only:**
```bash
# Nuclear option: reset and start over
supabase db reset
```

## Deploying to Production

### Step 1: Test Locally First

```bash
# Always test migrations locally first!
supabase db reset

# Verify everything works
# Test with your app
yarn mobile
```

### Step 2: Link to Remote Project

```bash
# One-time setup
supabase link --project-ref your-project-ref

# You'll need your project ref from Supabase dashboard
```

### Step 3: Push to Production

```bash
# CAUTION: This affects production data!
supabase db push --linked

# Confirm when prompted
```

### Step 4: Verify in Production

```bash
# Check remote migration status
supabase migration list --linked
```

## Troubleshooting

### Error: "migration already applied"

**Solution:**
```bash
# Check status
supabase migration list

# If you need to re-apply, reset
supabase db reset
```

### Error: "relation already exists"

**Problem:** Trying to create a table that already exists

**Solution:**
```sql
-- Use IF NOT EXISTS
CREATE TABLE IF NOT EXISTS public.trips (...);
```

### Error: "syntax error in SQL"

**Problem:** Invalid SQL in migration

**Solution:**
1. Check SQL syntax
2. Test in Supabase Studio SQL Editor first
3. Fix migration file
4. Reset and re-apply: `supabase db reset`

### Error: "foreign key violation"

**Problem:** Inserting data that references non-existent records

**Solution:**
- Ensure seed data references valid IDs
- Create referenced records first
- Or use `ON DELETE CASCADE` in foreign keys

### Migrations Out of Order

**Problem:** Migration timestamps conflict

**Solution:**
```bash
# Rename migration file to fix order
mv supabase/migrations/20240115120000_new.sql \
   supabase/migrations/20240115130000_new.sql

# Reset to apply in new order
supabase db reset
```

## Best Practices

### DO:

✅ **Always test locally first**
```bash
supabase db reset  # Test full migration sequence
```

✅ **Use transactions for safety**
```sql
BEGIN;
-- Your changes
COMMIT;
```

✅ **Check for existing objects**
```sql
CREATE TABLE IF NOT EXISTS ...
DROP TABLE IF EXISTS ...
```

✅ **Add comments to complex SQL**
```sql
-- This index improves geospatial query performance
CREATE INDEX location_idx ON trips USING GIST(location);
```

✅ **Commit migrations to Git**
```bash
git add supabase/migrations/
git commit -m "feat: add trips table"
```

✅ **Document breaking changes**
```sql
-- BREAKING CHANGE: Renamed column 'name' to 'title'
ALTER TABLE trips RENAME COLUMN name TO title;
```

### DON'T:

❌ **Modify existing migrations**
- Create new migrations instead

❌ **Push to production without testing**
- Always test locally first

❌ **Forget Row Level Security**
```sql
-- Always enable RLS!
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
```

❌ **Hardcode production data**
- Migrations should work on empty databases

❌ **Delete migration files**
- They're part of your version history

## Quick Reference Commands

```bash
# Start local Supabase
yarn supabase:start

# Stop local Supabase
yarn supabase:stop

# Check status
yarn supabase:status

# Create new migration
yarn db:migration:create <name>

# Apply migrations (local)
yarn db:migrate
# or
supabase db push

# Reset database (local)
yarn db:reset
# or
supabase db reset

# List migrations
supabase migration list

# Connect to database
supabase db connect

# Run SQL query
supabase db query "SELECT * FROM trips LIMIT 5;"

# Generate TypeScript types
supabase gen types typescript --local > packages/shared/src/models/database.types.ts
```

## Need Help?

- See [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md) for migration workflow
- See [SUPABASE_CLI.md](SUPABASE_CLI.md) for CLI reference
- Check [Supabase Docs](https://supabase.com/docs/guides/database)
- Ask in team chat

## Summary Checklist

Initial setup with existing schema:
- [ ] Copy SQL schema
- [ ] Paste into `00000000000001_init_schema.sql`
- [ ] Run `supabase db reset`
- [ ] Verify in Supabase Studio
- [ ] Commit migration to Git
- [ ] Test with your app

Adding new features:
- [ ] Create new migration: `yarn db:migration:create <name>`
- [ ] Write SQL changes
- [ ] Test locally: `supabase db push`
- [ ] Commit migration to Git
- [ ] Deploy to production: `supabase db push --linked`

---

**Remember:** Migrations are your database version control. Treat them with care!
