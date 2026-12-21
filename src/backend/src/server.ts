import "dotenv/config";
import { employeeDemoEnabled } from "./db/demo/employee-demo-mode";
import { bootstrapCloudDemo } from "./db/demo/cloud-demo-bootstrap";
import { app } from "./app";

const port = Number(process.env.PORT ?? 4000);
const host = employeeDemoEnabled() ? "127.0.0.1" : "0.0.0.0";

async function startServer(): Promise<void> {
  if (process.env.CLOUD_DEMO_MODE === "true") {
    await bootstrapCloudDemo();
  }
  app.listen({ port, host }, () => {
    console.log(`E-Clearance API running on port ${port}`);
  });
}

void startServer().catch((error: unknown) => {
  console.error("Server startup failed:", error);
  process.exit(1);
});
