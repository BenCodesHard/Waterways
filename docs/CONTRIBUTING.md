# Contributing to Waterways

Thank you for your interest in contributing! This document provides guidelines for contributing to the project.

## Code of Conduct

- Be respectful and inclusive
- Provide constructive feedback
- Focus on what is best for the project
- Show empathy towards others

## Getting Started

1. **Fork the repository** (if external contributor)
2. **Clone your fork:**
   ```bash
   git clone <your-fork-url>
   cd waterways
   ```
3. **Install dependencies:**
   ```bash
   npm install
   ```
4. **Create a branch:**
   ```bash
   git checkout -b feature/my-feature
   ```

## Development Workflow

### 1. Make Your Changes

- Write clear, readable code
- Follow existing code style
- Add comments for complex logic
- Keep functions small and focused

### 2. Write Tests

Add tests for your changes in the `tests/` directory:

```typescript
// tests/shared/my-feature.test.ts
describe('My Feature', () => {
  it('should do something', () => {
    expect(myFeature()).toBe(expected);
  });
});
```

### 3. Run Quality Checks

Before committing, ensure all checks pass:

```bash
# Format code
npm run format

# Lint code
npm run lint:fix

# Type check
npm run type-check

# Run tests
npm test
```

### 4. Commit Your Changes

Use clear, descriptive commit messages following [Conventional Commits](https://www.conventionalcommits.org/):

```bash
# Features
git commit -m "feat: add user authentication"

# Bug fixes
git commit -m "fix: resolve database connection issue"

# Documentation
git commit -m "docs: update installation guide"

# Refactoring
git commit -m "refactor: simplify observation logic"

# Tests
git commit -m "test: add tests for trip creation"

# Chores
git commit -m "chore: update dependencies"
```

### 5. Push and Create PR

```bash
git push origin feature/my-feature
```

Then create a Pull Request on GitHub with:
- Clear description of changes
- Link to related issues
- Screenshots (if UI changes)
- Test results

## Pull Request Guidelines

### PR Title Format
Use the same format as commit messages:
- `feat: add new feature`
- `fix: resolve bug`
- `docs: update documentation`

### PR Description Template

```markdown
## Description
Brief description of what this PR does

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Tests pass locally
- [ ] Added new tests
- [ ] Manual testing completed

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Documentation updated
- [ ] No new warnings
```

## Code Style Guidelines

### TypeScript

```typescript
// ✅ Good
interface User {
  id: string;
  name: string;
  email: string;
}

function getUser(id: string): Promise<User> {
  return fetchUser(id);
}

// ❌ Bad
function getUser(id) {
  return fetchUser(id);
}
```

### React Components

```typescript
// ✅ Good - Functional component with types
interface Props {
  title: string;
  onPress: () => void;
}

export const Button: React.FC<Props> = ({ title, onPress }) => {
  return (
    <TouchableOpacity onPress={onPress}>
      <Text>{title}</Text>
    </TouchableOpacity>
  );
};

// ❌ Bad - No types
export const Button = ({ title, onPress }) => {
  return (
    <TouchableOpacity onPress={onPress}>
      <Text>{title}</Text>
    </TouchableOpacity>
  );
};
```

### Naming Conventions

- **Files**: `kebab-case.ts` or `PascalCase.tsx` (for components)
- **Variables**: `camelCase`
- **Constants**: `UPPER_SNAKE_CASE`
- **Components**: `PascalCase`
- **Functions**: `camelCase`
- **Interfaces/Types**: `PascalCase`

```typescript
// ✅ Good
const userName = 'John';
const MAX_RETRIES = 3;

function fetchUserData() { }

interface UserProfile { }

// ❌ Bad
const UserName = 'John';
const max_retries = 3;

function FetchUserData() { }

interface userProfile { }
```

## Testing Guidelines

### Test Structure

```typescript
describe('Component/Feature Name', () => {
  // Setup
  beforeEach(() => {
    // Initialize test state
  });

  // Teardown
  afterEach(() => {
    // Cleanup
  });

  it('should do specific thing', () => {
    // Arrange
    const input = 'test';
    
    // Act
    const result = myFunction(input);
    
    // Assert
    expect(result).toBe('expected');
  });
});
```

### Test Coverage

- Aim for 80%+ code coverage
- Test edge cases and error scenarios
- Mock external dependencies
- Keep tests simple and focused

## Documentation

### Code Comments

```typescript
// ✅ Good - Explains WHY
// Use exponential backoff to avoid overwhelming the server
await retryWithBackoff(fetchData);

// ❌ Bad - Explains WHAT (code already shows this)
// Retry fetching data
await retryWithBackoff(fetchData);
```

### JSDoc for Public APIs

```typescript
/**
 * Fetches user data from the database
 * @param userId - The unique identifier of the user
 * @returns Promise resolving to user data
 * @throws {Error} If user is not found
 */
export async function getUserData(userId: string): Promise<User> {
  // Implementation
}
```

## Project-Specific Guidelines

### Database Changes

When modifying database schema:
1. Update `packages/shared/src/database/schema.ts`
2. Update Supabase schema (if applicable)
3. Run `npm run types:generate`
4. Add migration logic for mobile app
5. Update documentation

### Adding Dependencies

Before adding a new dependency:
1. Check if functionality exists in existing deps
2. Consider bundle size impact
3. Verify license compatibility
4. Add to appropriate package.json (not root)

```bash
# Add to mobile app
cd apps/mobile
npm install package-name

# Add to shared package
cd packages/shared
npm install package-name
```

### Breaking Changes

If your change is breaking:
1. Clearly mark in PR title: `feat!: breaking change`
2. Explain migration path in PR description
3. Update documentation
4. Bump major version

## Review Process

1. **Automated Checks**: CI/CD runs tests, linting, type-checking
2. **Code Review**: At least one team member reviews
3. **Testing**: Reviewer tests changes locally
4. **Approval**: PR approved and merged

## Questions?

- Check existing documentation
- Search closed issues
- Ask in team chat
- Open a discussion issue

Thank you for contributing! 🎉
