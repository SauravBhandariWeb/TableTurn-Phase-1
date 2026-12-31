import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { Prisma } from "@prisma/client";

import { prisma } from "../src/lib/prisma";

const unique = randomUUID();

let companyAId = "";
let companyBId = "";
let outletAId = "";

before(async () => {
  const companyA = await prisma.company.create({
    data: {
      name: "Station Test Company A",
      slug: `station-test-a-${unique}`,
    },
  });
  companyAId = companyA.id;

  const companyB = await prisma.company.create({
    data: {
      name: "Station Test Company B",
      slug: `station-test-b-${unique}`,
    },
  });
  companyBId = companyB.id;

  const outletA = await prisma.outlet.create({
    data: {
      companyId: companyAId,
      name: "Station Test Outlet",
      code: `ST-${unique.slice(0, 8)}`,
    },
  });
  outletAId = outletA.id;
});

after(async () => {
  try {
    const companyIds = [companyAId, companyBId].filter(Boolean);

    if (companyIds.length > 0) {
      await prisma.station.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.outlet.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.company.deleteMany({
        where: { id: { in: companyIds } },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
});

test("station can be created within its own company's outlet", async () => {
  const station = await prisma.station.create({
    data: {
      companyId: companyAId,
      outletId: outletAId,
      name: "Kitchen Station",
      code: "KITCHEN",
    },
  });

  assert.equal(station.companyId, companyAId);
  assert.equal(station.outletId, outletAId);
});

test("database rejects a station linked to another company's outlet", async () => {
  await assert.rejects(
    prisma.station.create({
      data: {
        companyId: companyBId,
        outletId: outletAId,
        name: "Foreign Kitchen Station",
        code: "FOREIGN",
      },
    }),
    (error: unknown) => {
      assert.ok(
        error instanceof Prisma.PrismaClientKnownRequestError,
      );
      assert.equal(error.code, "P2003");
      return true;
    },
  );
});
