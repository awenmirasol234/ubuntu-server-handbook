# CebuTech Ginatilan Ubuntu Server Handbook

Static administrator handbook for the private CebuTech Ginatilan Ubuntu Server.

## Run locally

From this directory:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000`.

## Security

This handbook contains internal server addresses, service names, and filesystem
paths. Keep it on a private network or behind an authenticated reverse proxy.
The static files do not provide access control by themselves.

## Validate

Run the dependency-free static check:

```powershell
python tests/validate-handbook.py
```
