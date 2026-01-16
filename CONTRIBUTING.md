# Contributing to Terminal Context Manager

Thank you for your interest in contributing! 🎉

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- VS Code 1.107.0+
- Git

### Setup

```bash
# Clone the repository
git clone https://github.com/ZhiZeYi/tcm.git
cd tcm

# Install dependencies
npm install

# Open in VS Code
code .
```

### Development

```bash
# Watch mode (recommended for development)
npm run watch

# Or run specific watchers
npm run watch:esbuild
npm run watch:tsc
```

### Testing

Press `F5` in VS Code to launch the Extension Development Host.

```bash
# Run tests
npm test
```

## 📝 How to Contribute

### Reporting Bugs

1. Check if the issue already exists
2. Create a new issue with:
   - Clear title and description
   - Steps to reproduce
   - Expected vs actual behavior
   - VS Code version and OS

### Suggesting Features

1. Open an issue with the `enhancement` label
2. Describe the feature and use case
3. Discuss with maintainers before implementing

### Pull Requests

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes
4. Run tests: `npm test`
5. Run linter: `npm run lint`
6. Commit: `git commit -m 'Add amazing feature'`
7. Push: `git push origin feature/amazing-feature`
8. Open a Pull Request

## 🏗️ Project Structure

```
src/
├── extension.ts          # Extension entry point
├── models/               # Data models (Profile, Secret, SSHConnection)
├── services/             # Business logic
│   ├── ProfileManager.ts
│   ├── SecretManager.ts
│   ├── SSHManager.ts
│   └── TerminalLauncher.ts
├── views/                # UI components (TreeViews, Webviews)
├── utils/                # Utilities (i18n, helpers)
└── config/               # Configuration constants
```

## 📋 Code Style

- Use TypeScript
- Follow ESLint rules (`npm run lint`)
- Use meaningful variable names
- Add comments for complex logic
- Keep functions small and focused

## 🌍 Internationalization

When adding user-facing strings:

1. Add to `src/utils/i18n.ts`
2. Provide both English and Chinese translations

```typescript
// In i18n.ts
'zh-cn': {
  myNewString: '中文文本',
},
'en': {
  myNewString: 'English text',
}
```

## 📦 Building

```bash
# Type check
npm run check-types

# Lint
npm run lint

# Build for production
npm run package

# Create .vsix
npx vsce package
```

## 🙏 Thank You!

Every contribution helps make Terminal Context Manager better! 💪
