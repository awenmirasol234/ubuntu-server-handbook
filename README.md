# CTU Ginatilan Ubuntu Server Handbook

Zero-dependency, offline-first web handbook built from structured JavaScript runbook data extracted from [handbook.md](handbook.md), using pure HTML5, CSS3, ES-module JavaScript, self-hosted OFL fonts, and local Lucide SVG icons.

## Run locally

Because ES modules require HTTP, serve this directory locally with the built-in Node.js static server:

```powershell
node server.js
```

Open `http://127.0.0.1:8000` (override host/port with `HOST` and `PORT` environment variables if needed).

## Updating or expanding documentation

- **Edit content:** Update [js/handbook-data.js](js/handbook-data.js) (and keep [handbook.md](handbook.md) in sync as the source document). Reload the browser to see changes—no build step is required.
- **Add another documentation module:** Export a structured document object from a new module in `js/` and register it in `DOCS_MANIFEST` inside [js/docs-config.js](js/docs-config.js).

## Validate

Run the syntax check and JavaScript unit tests:

```powershell
node --check server.js; Get-ChildItem js\*.js | ForEach-Object { node --check $_.FullName }
node --test
```

## Security

This handbook contains internal server addresses, service names, and filesystem paths. Keep it on a private intranet or behind an authenticated reverse proxy. Static files do not provide access control by themselves.
