# Code Quality Tools

This project uses ESLint, Prettier, and TypeScript for code quality and consistency.

## Available Commands

### Linting

```bash
# Run ESLint across all workspaces
npm run lint

# Fix auto-fixable ESLint issues
npm run lint:fix
```

### Formatting

```bash
# Check if files are formatted correctly
npm run format:check

# Format all files
npm run format
```

### Type Checking

```bash
# Run TypeScript type checking across all workspaces
npm run type-check
```

## Configuration Files

- **`.eslintrc.js`** - ESLint configuration
- **`.prettierrc`** - Prettier formatting rules
- **`.eslintignore`** - Files to ignore for linting
- **`.prettierignore`** - Files to ignore for formatting

## ESLint Rules

The project extends:
- `eslint:recommended`
- `plugin:react/recommended`
- `plugin:react-hooks/recommended`
- `plugin:@typescript-eslint/recommended`
- `plugin:prettier/recommended`

## Prettier Configuration

- **Semi-colons**: Yes
- **Single quotes**: Yes
- **Trailing commas**: ES5
- **Print width**: 100 characters
- **Tab width**: 2 spaces
- **Arrow parens**: Always

## Pre-commit Recommendations

Consider setting up a pre-commit hook to run:
1. `npm run format`
2. `npm run lint:fix`
3. `npm run type-check`

This ensures all committed code meets quality standards.
