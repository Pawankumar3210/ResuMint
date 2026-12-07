# Security Policy

## Supported versions

ResuMint is actively maintained on the `main` branch. Security fixes are applied
to the latest code and the current production deployment.

| Version | Supported |
| --- | --- |
| Latest `main` branch | Yes |
| Current production deployment | Yes |
| Older commits, forks, and modified deployments | No |

## Reporting a vulnerability

Please do **not** open a public issue for a security vulnerability. Public
disclosure can put users at risk.

### Preferred: GitHub private vulnerability reporting

Use GitHub's private advisory flow:

**https://github.com/Pawankumar3210/ResuMint/security/advisories/new**

This keeps the report visible only to the maintainers and provides a private
space for reproduction details, impact assessment, and coordinated disclosure.

### Alternative: email

If you cannot use GitHub's private reporting flow, email:

**pawankumarg881156@gmail.com**

Use a subject line such as `Security report: ResuMint`.

### What to include

- A clear description of the vulnerability
- The affected page, component, or workflow
- Steps to reproduce the issue
- Potential impact and affected users
- Browser, operating system, and deployment URL if relevant
- A proof of concept, if one is safe to share
- Any suggested mitigation or fix

Do not include real resume data, credentials, or other sensitive information in
screenshots or logs. Redact anything that is not necessary to understand the
report.

## Response process

We aim to:

1. Acknowledge reports within 3 business days.
2. Complete an initial assessment within 10 business days.
3. Keep the reporter informed of meaningful progress.
4. Credit the reporter in the fix or advisory when requested and appropriate.

These are targets, not guarantees. Please allow reasonable time for a fix before
public disclosure.

## Scope

Security reports are especially relevant for:

- Resume data handling in the browser
- `localStorage` persistence and shared URL hashes
- PDF, DOCX, LaTeX, JSON, and plain-text import/export flows
- Cross-site scripting or unsafe HTML rendering
- Service worker and PWA behavior
- Dependency vulnerabilities with a realistic impact on this project

The following are generally out of scope:

- Social engineering or physical access attacks
- Vulnerabilities requiring a compromised browser, extension, or device
- Issues that only affect unsupported browsers or modified deployments
- Missing security headers with no demonstrated impact
- Denial-of-service reports caused solely by intentionally oversized local input
  without a realistic attack path

## User security guidance

ResuMint is designed to process resume data in the browser. Resume data is
normally stored in `localStorage`, and shared resume links encode the resume data
in the URL fragment after compression. Treat shared links as sensitive and do not
post them publicly unless you intend to share that resume content.

Keep your browser and operating system up to date, and use the latest deployed
version of ResuMint.

## Safe harbor

We will not pursue legal action against researchers who act in good faith,
avoid privacy violations and service disruption, and give us reasonable time to
address the issue before public disclosure. Good-faith security research is
welcome.
