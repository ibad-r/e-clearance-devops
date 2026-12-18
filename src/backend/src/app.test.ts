
import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app";

describe("Backend API smoke tests", () => {
  it("GET / renders the live status homepage with app version", async () => {
    const response = await request(app).get("/");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
    expect(response.text).toContain("E-Clearance Management System");
    expect(response.text).toContain("App Version:");
  });

  it("GET /health returns a healthy response with app version", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: "ok",
      service: "e-clearance-backend",
      version: expect.any(String),
      appVersionLabel: expect.stringContaining("App Version:"),
    });
  });

  it("GET /metrics exposes Prometheus metrics", async () => {
    await request(app).get("/health");
    const response = await request(app).get("/metrics");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("text/plain");
    expect(response.text).toContain("http_requests_total");
    expect(response.text).toContain("http_request_duration_seconds");
  });

  it("unknown endpoints return a 404 error", async () => {
    const response = await request(app).get(
      "/non-existing-route"
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Route not found",
      },
    });
  });
});
