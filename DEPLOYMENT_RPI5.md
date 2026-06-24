# Raspberry Pi 5 Marketing Deployment Notes

Date: 2026-06-18

## Target Environment
- Host: sarapriyain@192.168.0.64
- Device: Splendid-R1 (Raspberry Pi 5)
- App path: /home/sarapriyain/Projects/app/marketing
- PM2 app: marketing
- Public domain: marketing.velynxia.com
- Tunnel process: splendid-crm-tunnel (PM2-managed cloudflared)

## Today Learnings (2026-06-24)
- In app-growth ecosystem, each app is deployed from its own folder and restarted by its matching PM2 process. Never deploy one app from another app folder.
- Verified Marketing target: `/home/sarapriyain/Projects/app/marketing` with PM2 process `marketing`.
- Related app mapping (for cross-check before any deploy):
	- CRM: `/home/sarapriyain/Projects/app/crm` -> `splendid-crm`
	- Sales: `/home/sarapriyain/Projects/app/sales` -> `sales`
	- Automation: `/home/sarapriyain/Projects/app/automation` -> `automation`
	- Analytics: `/home/sarapriyain/Projects/app/analytics` -> `analytics`
	- CallCRM API: `/home/sarapriyain/Projects/app/callcrm/apps/api` -> `callcrm-api`
	- CallCRM Web: `/home/sarapriyain/Projects/app/callcrm/apps/web` -> `callcrm-web`
- Build and restart sequence should stay strict: sync files -> `npm run build` in target app folder -> `pm2 restart <app> --update-env` -> `pm2 save`.
- For this marketing app, campaign planning data now follows channel split + blog-led model (LinkedIn, Social, Blog, YouTube), so deployment checks should include `/marketing/dashboard`, `/marketing/campaigns`, and `/marketing/tasks`.

## Standard Update Process
1. Make changes in this repository.
2. Run local deploy file from repo root:

```powershell
./run-pi-deploy.ps1
```

This run file will:
1. Detect changed files in local git working tree.
2. Copy changed files to the Pi app folder.
3. Remove files on Pi if they were deleted locally.
4. Run build on Pi.
5. Restart PM2 process marketing.
6. Save PM2 process list.

## Optional Flags
```powershell
# Install dependencies before build
./run-pi-deploy.ps1 -InstallDeps

# Only sync and restart (skip build)
./run-pi-deploy.ps1 -SkipBuild

# Custom host/path/app
./run-pi-deploy.ps1 -PiHost "user@host" -RemoteRoot "/path" -Pm2App "marketing"
```

## Quick Health Checks
```bash
ssh sarapriyain@192.168.0.64 "pm2 describe marketing"
ssh sarapriyain@192.168.0.64 "curl -I -s http://127.0.0.1:3010/login | head -n 5"
curl -I -s https://marketing.velynxia.com/login | head -n 5
```

## Troubleshooting
- If app returns 500 on login, verify NEXTAUTH_SECRET and NEXTAUTH_URL env for PM2 process marketing.
- If domain returns 404 but local port works, check tunnel ingress in /home/sarapriyain/.cloudflared/crm-tunnel.yml and restart PM2 process splendid-crm-tunnel.
- If deploy script says no changed files, commit/save local changes first or edit tracked files.
