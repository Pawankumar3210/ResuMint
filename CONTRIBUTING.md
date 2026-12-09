# Contributing to ResuMint

Thank you for considering a contribution to ResuMint. This project is built
around a simple idea: creating a professional resume should be fast, private,
and accessible to everyone.

Whether you are fixing a bug, improving documentation, refining the UI, or
proposing a new feature, your help is welcome. By participating, you agree to
follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Table of Contents

- [Ways to contribute](#ways-to-contribute)
- [Before you start](#before-you-start)
- [Development setup](#development-setup)
- [Branch and commit conventions](#branch-and-commit-conventions)
- [Code and design standards](#code-and-design-standards)
- [Testing your changes](#testing-your-changes)
- [Submitting a pull request](#submitting-a-pull-request)
- [Reporting bugs](#reporting-bugs)
- [Requesting features](#requesting-features)
- [Security reports](#security-reports)
- [License](#license)

## Ways to contribute

- Report reproducible bugs using the bug report issue form.
- Suggest product improvements using the feature request form.
- Improve documentation, copy, accessibility, or test coverage.
- Submit focused code changes through a pull request.
- Help review existing pull requests and reproduce reported issues.

## Before you start

- Search existing issues and pull requests before opening a new one.
- For significant product, data-model, or dependency changes, open a feature
  request first so the approach can be discussed.
- Keep the project privacy-first. Do not add telemetry, tracking, remote resume
  storage, or a backend dependency unless the change has been explicitly
  discussed and approved.
- Never include real resume content, personal information, API keys, or other
  secrets in issues, screenshots, tests, or pull requests. Redact sensitive
  details before uploading images or logs.

## Development setup

### Prerequisites

- Node.js 20.9 or newer
- npm
- A modern browser such as Chrome, Edge, Firefox, or Safari

### Install and run

```bash
git clone https://github.com/Pawankumar3210/ResuMint.git
cd ResuMint
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

`npm install` runs a `postinstall` step that copies the PDF parsing worker into
`public/`. This is expected behavior, not an error.

## Branch and commit conventions

Create a focused branch from `main`:

```bash
git checkout -b feat/your-feature
git checkout -b fix/your-fix
git checkout -b docs/your-improvement
```

Use clear, conventional commit messages:

```text
feat: add a new resume template
fix: preserve line breaks in project descriptions
docs: clarify local data storage
test: cover JSON Resume date formatting
chore: update dependencies
```

Keep commits scoped to one logical change. Avoid combining unrelated formatting,
refactoring, and feature work in the same pull request.

## Code and design standards

- Write TypeScript and keep the project type-safe. Avoid `any` unless it is
  genuinely unavoidable and documented in the pull request.
- Follow the existing component patterns, naming conventions, and Tailwind tokens.
- Prefer small, reusable components and pure utility functions.
- Preserve keyboard accessibility, visible focus states, reduced-motion support,
  and responsive behavior from 320 px upward.
- Keep the client-side, zero-backend architecture intact unless the change has
  been discussed first.
- Update documentation when behavior, setup, or user-facing copy changes.
- Do not add a dependency when the same result can be achieved cleanly with the
  existing stack.

## Testing your changes

Run the required checks before opening a pull request:

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
npm run test:e2e
```

`npm run test:e2e` starts the production build on port 3100. Install the browser
once with `npx playwright install chromium` if it is not already available.

For UI changes, also verify:

- Light and dark themes
- Desktop, tablet, and 320 px mobile widths
- Keyboard navigation and focus behavior
- Empty, demo, and populated resume states

For import/export changes, verify the affected format from the download or import
dialog. Use dummy data only. For changes to shared links, test both the sender
and recipient flows.

If you add a bug fix, include a regression test when the existing test setup
supports it. If a change cannot be covered by automated tests yet, describe the
manual verification in your pull request.

## Submitting a pull request

1. Rebase or merge the latest `main` into your branch.
2. Run the checks listed above.
3. Fill out the pull request template completely.
4. Link the related issue with `Closes #123` when applicable.
5. Include before/after screenshots or a short recording for visual changes.
6. Keep the pull request focused and explain any tradeoffs or follow-up work.

A maintainer will review the change as soon as possible. Reviews may request
smaller commits, additional tests, accessibility fixes, or documentation
updates.

## Reporting bugs

Use the **Bug report** issue form and include:

- A clear description of the problem
- Exact steps to reproduce it
- Expected and actual behavior
- Browser, operating system, and device
- Relevant console errors with sensitive data removed
- Screenshots or recordings with personal resume data redacted

Please do not open a public issue for a security vulnerability. Follow the
process in [SECURITY.md](SECURITY.md).

## Requesting features

Use the **Feature request** issue form. Describe the problem first, then the
proposed solution. Include alternatives you considered, mockups if available,
and whether the feature would affect privacy, offline behavior, exports, or the
local data model.

## Security reports

Security issues should be reported privately through GitHub's private
vulnerability reporting or by email. See [SECURITY.md](SECURITY.md) for full
instructions. Do not disclose a vulnerability publicly until it has been reviewed
and addressed.

## License

By contributing, you agree that your contributions will be licensed under the
[MIT License](LICENSE).
