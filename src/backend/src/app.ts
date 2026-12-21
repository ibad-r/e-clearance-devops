import { certificatesRouter } from "./modules/account/certificates";
import { notificationsRouter } from "./modules/account/notifications";
import { employeeDemoEnabled } from "./db/demo/employee-demo-mode";
import { employeeDemoSequentialConfig } from "./db/demo/employee-demo-data";
import { createDemoPanelRouter, createDemoPanelStaticRouter } from "./db/demo/demo-panel.routes";
import { createEmployeeSignup, employeeSignupSchemas } from "./modules/auth/employee-signup";
import { createSignupRouter } from "./modules/auth/student-signup.routes";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import { db } from "./db";
import { readStudentMockData, type StudentMockTransaction } from "./db/student-mock";
import { errorHandler } from "./middleware/errorHandler";
import { metricsHandler, metricsMiddleware } from "./middleware/metrics";
import { requireAuth } from "./middleware/requireAuth";
import { getAppVersion, getAppVersionLabel } from "./version";
import { requireRole } from "./middleware/requireRole";
import { authRouter } from "./modules/auth/auth.routes";
import { createEmployeeCaseService } from "./modules/employee/employee.service";
import { createEmployeeRouter } from "./modules/employee/employee.routes";
import { loadSequentialConfig } from "./modules/employee/employee.sequential-config";
import { createStudentRouter } from "./modules/student/student.routes";
import { createStudentService } from "./modules/student/student.service";


import { loadClearanceOptions } from "./modules/verification/clearance.config";

const clearanceOptions = loadClearanceOptions();
const mockClearanceEnabled = process.env.STUDENT_MOCK_CLEARANCE_ENABLED === "true";
if (mockClearanceEnabled && !["development", "test"].includes(process.env.NODE_ENV ?? "")) {
  throw new Error("Student mock clearance requires a development or test environment");
}

export const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(metricsMiddleware);

app.get("/", (_req, res) => {
  const versionLabel = getAppVersionLabel();
  res.status(200).type("html").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>E-Clearance Management System — Live API</title>
  <style>
    body{margin:0;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f8fafc;color:#0f172a;display:grid;place-items:center;min-height:100vh;padding:24px}
    .card{max-width:640px;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:32px;box-shadow:0 12px 30px rgba(15,23,42,.06)}
    .top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .badge{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:99px;font-size:12px;font-weight:700}
    .live{background:#dcfce7;color:#16a34a}
    .ver{background:#eff6ff;color:#2563eb;border:1px solid #bfdbfe}
    h1{margin:16px 0 6px;font-size:26px;font-weight:800;letter-spacing:-.4px}
    p{margin:0;color:#475569;font-size:14.5px;line-height:1.55}
    .links{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:22px}
    .link{display:block;padding:14px 16px;border-radius:14px;border:1px solid #e2e8f0;text-decoration:none;color:#0f172a;background:#f8fafc}
    .link:hover{border-color:#2563eb;background:#eff6ff}
    .link strong{display:block;font-size:14px;margin-bottom:3px;color:#2563eb}
    .link span{font-size:12px;color:#64748b}
    .stack{margin-top:20px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b}
  </style>
</head>
<body>
  <main class="card">
    <div class="top">
      <span class="badge live">&#9679; LIVE SERVICE</span>
      <span class="badge ver">${versionLabel}</span>
    </div>
    <h1>E-Clearance Management System</h1>
    <p>Automated Student (5-Department) &amp; Employee (14-Area) University Clearance API — containerized with Docker, orchestrated with Kubernetes, deployed via GitHub Actions CI/CD, and monitored with Prometheus, Grafana &amp; Loki.</p>
    <div class="links">
      <a class="link" href="/health"><strong>GET /health</strong><span>Service health &amp; live version JSON</span></a>
      <a class="link" href="/metrics"><strong>GET /metrics</strong><span>Live Prometheus scrape metrics</span></a>
    </div>
    <div class="stack">DevOps Phase-2 MVP &middot; Multi-Stage Non-Root Docker &middot; K8s RollingUpdate &middot; Trivy Scan &middot; Prometheus / Grafana / Loki</div>
  </main>
</body>
</html>`);
});

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "e-clearance-backend",
    version: getAppVersion(),
    appVersionLabel: getAppVersionLabel(),
  });
});

app.get("/metrics", (req, res, next) => {
  void metricsHandler(req, res).catch(next);
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/certificates", certificatesRouter);
app.use("/api/v1/notifications", notificationsRouter);

const cloudDemo = process.env.CLOUD_DEMO_MODE === "true";
const demo = employeeDemoEnabled();
if (demo) app.use("/api/v1/auth/employee/signup", createSignupRouter(employeeSignupSchemas, "Employee", createEmployeeSignup(db)));
if (cloudDemo || ((demo || mockClearanceEnabled) && process.env.NODE_ENV === "development")) {
  app.use("/api/v1/demo-panel", createDemoPanelRouter(db));
  app.use("/demo-panel", createDemoPanelStaticRouter());
}
const sequentialConfig = (demo || cloudDemo) ? employeeDemoSequentialConfig : loadSequentialConfig();
const employeeService = createEmployeeCaseService(db, {
  ...clearanceOptions.employee,
  ...(sequentialConfig ? { sequentialConfig } : {}),
});

app.use(
  "/api/v1/employee",
  requireAuth,
  requireRole("EMPLOYEE"),
  createEmployeeRouter(employeeService, (req) => {
    if (!req.auth) return undefined;

    return {
      userId: req.auth.userId,
      role: req.auth.role,
    };
  }),
);

app.use(
  "/api/v1/student",
  requireAuth,
  requireRole("STUDENT"),
  createStudentRouter(createStudentService(db, {
    ...clearanceOptions.student,
    ...((mockClearanceEnabled || cloudDemo) ? { sequentialDataProvider: (sapId: string, tx: StudentMockTransaction) => readStudentMockData(tx, sapId) } : {}),
  }), (req) => req.auth
    ? { userId: req.auth.userId, role: req.auth.role } : undefined),
);



app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Route not found",
    },
  });
});

app.use(errorHandler);
