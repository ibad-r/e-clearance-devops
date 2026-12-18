# E-Clearance Management System — DevOps Phase-2 MVP & CI/CD Pipeline

End-to-end containerized, Kubernetes-orchestrated, CI/CD-automated, and fully observable DevOps implementation of the **E-Clearance Management System** (digitizing Riphah International University's 14-area Employee Clearance and 5-department Student Clearance workflows) using **100% free-tier tooling**.

---

## 1. End-to-End DevOps Architecture

![E-Clearance DevOps Architecture Diagram](docs/architecture-diagram.jpg)

```mermaid
flowchart LR
  Dev["Developer Push / PR"] --> GH["GitHub Repo (Branch Protection on main)"]
  GH --> CI["GitHub Actions CI/CD (.github/workflows/cicd.yml)"]
  CI --> LintTest["1. Lint, Typecheck & Unit Tests (Node + Flutter)"]
  LintTest --> BuildScan["2. Multi-Stage Docker Build + Trivy CVE Scan"]
  BuildScan --> GHCR["3. Push to GHCR (ghcr.io :latest & :short-sha)"]
  GHCR --> CD["4. Automated CD (K8s RollingUpdate / Render Hook)"]
  CD --> Cluster["Kubernetes / Cloud Runtime"]
  subgraph Cluster["Runtime Environment (eclearance namespace)"]
    Ing["Nginx Ingress / Proxy (:8080)"]
    FE["Frontend Pods (Flutter Web · Non-Root UID 101 · 2 Replicas)"]
    BE["Backend Pods (Express TS + React Portal · Non-Root UID 1000 · 2 Replicas)"]
    DB["PostgreSQL 16 (PVC + ClusterIP)"]
    Ing --> FE
    Ing --> BE
    BE --> DB
  end
  subgraph Obs["Full-Stack Observability"]
    Prom["Prometheus (:9090) scrapes /metrics + Alert Rules"]
    Loki["Loki (:3100) + Promtail (Container Logs)"]
    Graf["Grafana (:3000) Visual Dashboards"]
    BE --> Prom
    Cluster --> Loki
    Prom --> Graf
    Loki --> Graf
  end
```

---

## 2. Repository Structure

```text
e-clearance-devops/
├── src/
│   ├── backend/                     # Express + TypeScript API, Drizzle ORM, Prometheus /metrics, React Demo Portal
│   └── frontend/                    # Flutter Web / Mobile client (Student 5-dept & Employee 14-area clearance)
├── docker/
│   ├── Dockerfile.backend           # Multi-stage Node 22 Slim (non-root USER node + /health check)
│   ├── Dockerfile.frontend          # Multi-stage Flutter Web + non-root nginxinc/nginx-unprivileged (UID 101)
│   └── nginx.conf                   # SPA routing + reverse proxy (/api, /health, /metrics, /demo-panel)
├── k8s/
│   ├── 00-namespace.yaml            # Dedicated eclearance namespace
│   ├── 01-configmap.yaml            # Non-sensitive runtime configuration
│   ├── 02-secret.example.yaml       # Secret template (no real credentials committed)
│   ├── 03-postgres.yaml             # Postgres 16 PVC, Deployment & ClusterIP Service
│   ├── 04-backend.yaml              # Backend Deployment (2 replicas, RollingUpdate, probes) & ClusterIP
│   ├── 05-frontend.yaml             # Frontend Deployment (2 replicas, RollingUpdate, probes) & NodePort
│   └── 06-ingress.yaml              # Nginx Ingress routing rules
├── monitoring/
│   ├── prometheus/
│   │   ├── prometheus.yml           # Scrape config for backend:4000/metrics
│   │   └── alert_rules.yml          # HighHttp5xxErrorRate (>5% over 2m) & BackendServiceDown
│   ├── loki/loki-config.yml         # Loki centralized log storage config
│   ├── promtail/promtail-config.yml # Promtail Docker container log shipper
│   └── grafana/
│       ├── provisioning/            # Auto-provisioned Prometheus + Loki datasources & dashboard loader
│       └── dashboards/eclearance-overview.json
├── .github/workflows/cicd.yml       # Lint -> Test -> Build -> Trivy Scan -> GHCR Push -> Auto-Deploy
├── docker-compose.yml               # Single-command full local stack (App + DB + Monitoring)
├── render.yaml                      # Free-tier Render Blueprint for live public HTTPS deployment
└── docs/DEMO_VIDEO_SCRIPT.md        # 3-5 minute live verification recording guide
```

---

## 3. Quick Start (Local Full Stack with Docker Compose)

```bash
cp .env.docker.example .env
docker compose up --build
```

| Service | Local URL | Purpose |
|---|---|---|
| **E-Clearance Web App (Flutter + Nginx)** | http://localhost:8080 | Student & Employee Clearance UI (`App Version: v1.0.0`) |
| **Backend API Health & Version** | http://localhost:8080/health | JSON health check + `appVersionLabel` |
| **Prometheus Metrics** | http://localhost:8080/metrics | `http_requests_total`, P95/P99 latency, CPU & memory |
| **Grafana Dashboards** | http://localhost:3000 | Pre-loaded **E-Clearance System — Full-Stack Observability** (`admin`/`admin`) |
| **Prometheus UI & Alerts** | http://localhost:9090 | Scrape targets & `HighHttp5xxErrorRate` alert status |
| **Loki API** | http://localhost:3100/ready | Centralized log aggregation backend |
| **Mailpit (Demo OTPs)** | http://localhost:8025 | Local SMTP inbox for demo OTP verification |

---

## 4. Kubernetes Deployment (`/k8s`)

Works on **Minikube**, **Kind**, **K3s**, or **Docker Desktop Kubernetes**:

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml

# Create Kubernetes Secret without committing credentials to Git
kubectl create secret generic eclearance-secrets -n eclearance \
  --from-literal=POSTGRES_PASSWORD='StrongLocalPassword123!' \
  --from-literal=DATABASE_URL='postgresql://eclearance:StrongLocalPassword123!@postgres:5432/e_clearance' \
  --from-literal=JWT_SECRET='replace-with-a-32-character-random-secret-key'

kubectl apply -f k8s/03-postgres.yaml
kubectl apply -f k8s/04-backend.yaml
kubectl apply -f k8s/05-frontend.yaml
kubectl apply -f k8s/06-ingress.yaml

kubectl -n eclearance get pods,svc,ingress
```

---

## 5. Free Cloud Deployment (Render.com) & Live CI/CD Verification Protocol

1. In [Render Dashboard](https://dashboard.render.com), choose **New → Blueprint**, connect `ibad-r/e-clearance-devops`, and apply `render.yaml` (provisions free PostgreSQL + Docker Web Service).
2. Copy the Render **Deploy Hook URL** and your live HTTPS URL into GitHub **Settings → Secrets and variables → Actions**:
   - `DEPLOY_HOOK_URL` = your Render Deploy Hook URL
   - `LIVE_APP_URL` = your live Render URL (e.g. `https://eclearance-backend.onrender.com`)
   - *(Optional for K8s cluster CD)* `KUBE_CONFIG_B64` = base64-encoded kubeconfig
3. **Live Verification Test (Task 2.5):**
   - Update `DEFAULT_APP_VERSION` in `src/backend/src/version.ts` (and `kAppVersion` in `src/frontend/lib/core/config/app_version.dart`) from `"v1.0.0"` to `"v1.0.1 - Live Change Verified"`.
   - Open a PR and merge to `main`.
   - Watch **GitHub Actions** execute: `Lint & Test → Docker Build → Trivy Scan → GHCR Push → Auto-Deploy`.
   - Refresh `<LIVE_APP_URL>/health` — `"appVersionLabel": "App Version: v1.0.1 - Live Change Verified"` renders live with zero manual restarts.

---

## 6. Core API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service health & dynamic `APP_VERSION` |
| `GET` | `/metrics` | Prometheus metrics (`http_requests_total`, `http_request_duration_seconds`, CPU/memory) |
| `POST` | `/api/v1/auth/login` | Shared JWT authentication (Student & Employee) |
| `POST` | `/api/v1/auth/employee/signup/*` | Employee 3-step OTP signup flow |
| `GET/POST` | `/api/v1/employee/cases` | Employee 14-area sequential clearance & recheck |
| `GET/POST` | `/api/v1/student/requests` | Student 5-department clearance & recheck |
| `GET` | `/api/v1/certificates/*` | Downloadable PDF clearance certificate with QR verification |
| `GET` | `/api/v1/notifications` | Persistent role-isolated in-app notifications |

---

## 7. Team Contributions

| Member | SAP ID | Primary Contributions |
|---|---|---|
| **Ibad Ur Rehman** | `56468` | Flutter Frontend, DevOps Pipeline Architecture, Dockerization, K8s & CI/CD Integration |
| **Abdul Ahad** | `53936` | Backend API Architecture, Sequential Clearance Engine, PR Reviews & Testing |
| **Mustafa Tahir** | `56462` | Observability Stack Verification (Prometheus, Grafana, Loki) & QA |
| **Afaq Ahmed** | `53749` | Architecture Documentation, API Testing & Demo Verification |
| **Sudais Malik** | `53006` | End-to-End Testing, PR Reviews & Live Demo Recording |
