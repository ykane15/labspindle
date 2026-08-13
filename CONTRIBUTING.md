# Contributing to LabSpindle

Thank you for your interest in contributing to LabSpindle! This document provides guidelines for contributing.

## Getting Started

1. **Fork** the repository on GitHub
2. **Clone** your fork locally
3. **Create a branch** for your feature or fix
4. **Make your changes**
5. **Submit a Pull Request**

## Development Setup

```bash
git clone https://github.com/YOUR_USERNAME/labspindle.git
cd labspindle/labspindle
npm install
cargo tauri dev
```

## Code Style

- **TypeScript**: Use strict mode. Prefer explicit types over `any`.
- **React**: Functional components with hooks. No class components.
- **CSS**: Use Tailwind utility classes. Avoid custom CSS when possible.
- **Rust**: Follow `rustfmt` and `clippy` conventions.

## Commit Messages

Use conventional commits:

```
feat: add new feature
fix: resolve bug
docs: update documentation
refactor: restructure code
test: add tests
chore: maintenance tasks
```

## Pull Request Process

1. Update documentation if needed
2. Ensure your code builds without errors
3. Test on your local machine
4. Reference any related issues

## Feature Requests

Open an issue with the `enhancement` label and describe:
- What problem it solves
- How it should work
- Why it's useful for researchers

## Bug Reports

Open an issue with the `bug` label and include:
- Steps to reproduce
- Expected vs actual behavior
- Your OS and LabSpindle version

## Areas Needing Help

- 🔌 **Plugins**: Build integrations for popular tools (Zotero, Obsidian, etc.)
- 🌐 **i18n**: Translation to more languages
- 🧪 **Testing**: Unit and integration tests
- 📖 **Documentation**: User guides, tutorials

## Code of Conduct

Be respectful, constructive, and inclusive. We're building this for the research community.
