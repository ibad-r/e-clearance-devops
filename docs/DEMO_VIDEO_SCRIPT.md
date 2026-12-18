# Live Verification Demo Video Script (3–5 Minutes, Unedited)

Record your screen in one continuous 3–5 minute take covering all 5 required rubric items:

## 0:00 – 0:45 | (a) MVP Application Functionality
1. Show the live public URL (or `http://localhost:8080`) with **`App Version: v1.0.0`** visible on the welcome screen and **`GET /health`** showing `"appVersionLabel": "App Version: v1.0.0"`.
2. Briefly walk through logging in / viewing the E-Clearance Student & Employee clearance workflow and Department Records Portal (`/demo-panel`).

## 0:45 – 1:30 | (b) Make a Live Code Change via PR to `main`
1. Open `src/backend/src/version.ts` (and `src/frontend/lib/core/config/app_version.dart`) on a feature branch.
2. Change `"v1.0.0"` to `"v1.0.1 - Live Change Verified"`.
3. Push the branch, open a PR against `main` (showing branch protection active!), and merge the PR.

## 1:30 – 3:00 | (c) Watch Automated GitHub Actions CI/CD Pipeline
1. Open **GitHub → Actions → E-Clearance CI/CD Pipeline**.
2. Show each stage running automatically:
   - `1. Backend Lint, Typecheck & Unit Tests`
   - `2. Frontend Analyze & Widget Tests`
   - `3. Docker Build, Trivy Security Scan & Push (GHCR)` — click into the Trivy table and GHCR `:latest` + `:<short-sha>` push.
   - `4. Continuous Deployment & Live Verification`

## 3:00 – 3:45 | (d) Live Zero-Downtime Verification
1. Without restarting any server or cluster manually, refresh `<LIVE_APP_URL>/health` (and the Web UI).
2. Point out **`App Version: v1.0.1 - Live Change Verified`** rendered live!

## 3:45 – 4:45 | (e) Prometheus, Grafana & Loki Observability
1. Open **Grafana (`http://localhost:3000`) → E-Clearance System — Full-Stack Observability**.
2. Refresh `/health` a few times and show live updates on all panels:
   - HTTP Request Rate & P95/P99 Latency
   - HTTP 5xx Error Rate (%)
   - System CPU & Memory Consumption
   - Live Loki Container Log Stream
3. Open **Prometheus (`http://localhost:9090/alerts`)** to show the active **`HighHttp5xxErrorRate`** (> 5% for 2m) alert rule.
