import path from "node:path";
import argon2 from "argon2";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db } from "../index";
import * as s from "../schema";
import { employeeDemo } from "./employee-demo-data";
import { seedFixedStudents } from "./seed-students";

const DEFAULT_DEMO_PASSWORD = "DemoPassword123!";
const PRE_REGISTERED_EMPLOYEES = 5;

export async function bootstrapCloudDemo(): Promise<void> {
  if (process.env.CLOUD_DEMO_MODE !== "true") {
    return;
  }

  const demoPassword = process.env.DEMO_ACCOUNT_PASSWORD || DEFAULT_DEMO_PASSWORD;
  const migrationsFolder = path.resolve(process.cwd(), "drizzle");

  console.log("[cloud-demo] Running Drizzle migrations...");
  await migrate(db, {
    migrationsFolder,
    migrationsSchema: "drizzle",
    migrationsTable: "__drizzle_migrations",
  });

  console.log("[cloud-demo] Seeding 14-area employee demo fixtures...");
  const profiles = employeeDemo.roster.map((entry) => entry.profile);
  const records = employeeDemo.pairs.flatMap((pair) => (pair.record ? [pair.record] : []));

  await db.transaction(async (tx) => {
    await tx.insert(s.employeeCategories).values(employeeDemo.category).onConflictDoNothing();
    await tx.insert(s.clearanceDepartments).values(employeeDemo.departments).onConflictDoNothing();
    await tx.insert(s.clearanceRules).values(employeeDemo.rules).onConflictDoNothing();
    await tx.insert(s.workflowTemplates).values(employeeDemo.template).onConflictDoNothing();
    await tx.insert(s.workflowStageTemplates).values(employeeDemo.mappings).onConflictDoNothing();
    await tx.insert(s.employees).values(profiles).onConflictDoNothing();
    await tx.insert(s.departmentDemoRecords).values(records).onConflictDoNothing();
  });

  console.log("[cloud-demo] Ensuring pre-registered demo employee accounts...");
  const passwordHash = await argon2.hash(demoPassword, { type: argon2.argon2id });

  for (const entry of employeeDemo.roster.slice(0, PRE_REGISTERED_EMPLOYEES)) {
    await db.transaction(async (tx) => {
      const [existingUser] = await tx
        .select({ id: s.users.id })
        .from(s.users)
        .where(eq(s.users.email, entry.email))
        .limit(1);

      let userId = existingUser?.id;
      if (!userId) {
        const [created] = await tx
          .insert(s.users)
          .values({
            email: entry.email,
            passwordHash,
            fullName: entry.profile.fullName,
            role: "EMPLOYEE",
            isActive: true,
          })
          .returning({ id: s.users.id });
        userId = created?.id;
      }

      if (userId) {
        const [emp] = await tx
          .select({ userId: s.employees.userId })
          .from(s.employees)
          .where(eq(s.employees.id, entry.profile.id))
          .limit(1);
        if (emp && !emp.userId) {
          await tx
            .update(s.employees)
            .set({ userId })
            .where(eq(s.employees.id, entry.profile.id));
        }
      }
    });
  }

  console.log("[cloud-demo] Seeding 11 pre-registered student demo fixtures...");
  await seedFixedStudents(db, demoPassword);

  console.log("[cloud-demo] Bootstrap complete.");
}
