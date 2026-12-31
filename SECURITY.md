# Security Policy

## Security Architecture

Dayring is designed as a **100% client-side, local-first static application** with zero backend infrastructure:

- **No servers, databases, or authentication**: There are no hosted user accounts, API keys, or remote endpoints.
- **No external network requests**: All fonts, icons, audio chimes (Web Audio API), and PNG summary cards are rendered locally on-device.
- **Strict Content Security Policy**: Production builds automatically inject a strict CSP (`default-src 'self'`, `script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`).
- **Untrusted Import Defense**: Restored `.json` backup files are capped at 512 KB, parsed safely, stripped of control characters, and validated against strict Zod schemas before entering application state.
- **Zero-Server QR Sync Defense**: QR transfers use client-only URL fragments (`#sync=`) that browsers never send in HTTP requests, enforce an 8 KB encoded cap and 64 KB decompression ceiling against zip-bomb payloads, validate every field with Zod, and immediately strip the fragment from browser history.
- **Offline Service Worker Scope**: The PWA Service Worker caches strictly same-origin `GET` assets and never intercepts cross-origin requests.
- **Safe Output Encoding**: React escapes all rendered text by default (zero `dangerouslySetInnerHTML` and zero `eval`), and `.ics` calendar exports escape RFC 5545 control tokens.

## Supported Versions

Security fixes are applied directly to the `main` branch.

## Reporting a Vulnerability

If you discover a security issue (such as a client-side XSS vector, CSP bypass, or dependency vulnerability), please open a private security advisory on GitHub or contact the maintainer before public disclosure.
