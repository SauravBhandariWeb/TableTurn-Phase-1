import { Prisma, StaffRole } from "@prisma/client";

import { env } from "../src/config/env";
import { hashPassword } from "../src/lib/auth-crypto";
import { prisma } from "../src/lib/prisma";

async function main() {
  if (env.nodeEnv === "production") {
    throw new Error("Local bootstrap cannot run in production.");
  }

  const database = new URL(env.databaseUrl);

  if (!["localhost", "127.0.0.1"].includes(database.hostname)) {
    throw new Error("Bootstrap is restricted to a local database.");
  }

  const companyName = process.env.BOOTSTRAP_COMPANY_NAME?.trim();
  const companySlug = process.env.BOOTSTRAP_COMPANY_SLUG?.trim();
  const adminName = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
  const loginId = process.env.BOOTSTRAP_ADMIN_LOGIN?.trim();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!companyName || !companySlug || !adminName || !loginId || !password) {
    throw new Error("All bootstrap environment variables are required.");
  }

  if (
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(companySlug) ||
    password.length < 12 ||
    password.length > 1024 ||
    companyName.length > 150 ||
    adminName.length > 150 ||
    loginId.length > 254
  ) {
    throw new Error("Invalid bootstrap input.");
  }

  const passwordHash = await hashPassword(password);

  const admin = await prisma.$transaction(
    async (tx) => {
      let company = await tx.company.findUnique({
        where: { slug: companySlug },
      });

      if (!company) {
        company = await tx.company.create({
          data: {
            name: companyName,
            slug: companySlug,
          },
        });
      } else if (company.name !== companyName) {
        throw new Error("Existing company name does not match.");
      }

      if (!company.isActive) {
        throw new Error("Company is inactive.");
      }

      const existingStaff = await tx.staff.count({
        where: { companyId: company.id },
      });

      if (existingStaff > 0) {
        throw new Error("Company already has staff. Bootstrap refused.");
      }

      return tx.staff.create({
        data: {
          companyId: company.id,
          outletId: null,
          fullName: adminName,
          loginId,
          passwordHash,
          role: StaffRole.ADMINISTRATOR,
        },
        select: {
          id: true,
          companyId: true,
          fullName: true,
          loginId: true,
          role: true,
        },
      });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    },
  );

  console.log("Initial administrator created successfully.");
  console.log(admin);
}

main()
  .catch((error: unknown) => {
    console.error(
      "Bootstrap failed:",
      error instanceof Error ? error.message : String(error),
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
