import { Prisma, StaffRole } from "@prisma/client";
import { Router } from "express";

import { hashPassword } from "../lib/auth-crypto";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";

const router = Router();

function isStaffRole(value: unknown): value is StaffRole {
  return (
    typeof value === "string" &&
    Object.values(StaffRole).includes(value as StaffRole)
  );
}

// GET /api/v1/staff
// Returns only staff belonging to the authenticated company.
// Outlet-scoped users see only their assigned outlet.
router.get(
  "/",
  authenticate,
  authorize("staff:read"),
  async (req, res, next) => {
    try {
      const auth = req.auth;

      if (!auth) {
        return res.status(401).json({
          status: "error",
          message: "Authentication required",
        });
      }

      const staff = await prisma.staff.findMany({
        where: {
          companyId: auth.companyId,
          ...(auth.outletId ? { outletId: auth.outletId } : {}),
        },
        select: {
          id: true,
          fullName: true,
          loginId: true,
          role: true,
          companyId: true,
          outletId: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 100,
      });

      return res.status(200).json({
        status: "success",
        data: staff,
      });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/v1/staff
// Creates a staff account within the authenticated company.
router.post(
  "/",
  authenticate,
  authorize("staff:manage"),
  async (req, res, next) => {
    try {
      const auth = req.auth;

      if (!auth) {
        return res.status(401).json({
          status: "error",
          message: "Authentication required",
        });
      }

      if (
        !req.body ||
        typeof req.body !== "object" ||
        Array.isArray(req.body)
      ) {
        return res.status(400).json({
          status: "error",
          message: "Invalid request body",
        });
      }

      const body = req.body as Record<string, unknown>;
      const { fullName, loginId, password, role } = body;

      if (
        typeof fullName !== "string" ||
        !fullName.trim() ||
        fullName.length > 150 ||
        typeof loginId !== "string" ||
        !loginId.trim() ||
        loginId.length > 254 ||
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 1024 ||
        !isStaffRole(role)
      ) {
        return res.status(400).json({
          status: "error",
          message: "Valid fullName, loginId, password and role are required",
        });
      }

      let targetOutletId: string | null;

      if (auth.outletId !== null) {
        // Outlet managers cannot create company-wide or higher-privilege staff.
        if (
          role === StaffRole.ADMINISTRATOR ||
          role === StaffRole.OUTLET_MANAGER
        ) {
          return res.status(403).json({
            status: "error",
            message: "You cannot assign this staff role",
          });
        }

        if (
          body.outletId !== undefined &&
          body.outletId !== auth.outletId
        ) {
          return res.status(404).json({
            status: "error",
            message: "Outlet not found",
          });
        }

        targetOutletId = auth.outletId;
      } else {
        if (
          body.outletId !== undefined &&
          body.outletId !== null &&
          typeof body.outletId !== "string"
        ) {
          return res.status(400).json({
            status: "error",
            message: "Invalid outletId",
          });
        }

        targetOutletId =
          typeof body.outletId === "string" ? body.outletId : null;
      }

      // Administrator is company-wide. Other roles must have an outlet.
      if (
        (role === StaffRole.ADMINISTRATOR && targetOutletId !== null) ||
        (role !== StaffRole.ADMINISTRATOR && targetOutletId === null)
      ) {
        return res.status(400).json({
          status: "error",
          message: "A valid outlet assignment is required for this role",
        });
      }

      if (targetOutletId !== null) {
        const outlet = await prisma.outlet.findFirst({
          where: {
            id: targetOutletId,
            companyId: auth.companyId,
            isActive: true,
          },
          select: { id: true },
        });

        if (!outlet) {
          return res.status(404).json({
            status: "error",
            message: "Outlet not found",
          });
        }
      }

      const passwordHash = await hashPassword(password);

      const createdStaff = await prisma.staff.create({
        data: {
          companyId: auth.companyId,
          outletId: targetOutletId,
          fullName: fullName.trim(),
          loginId: loginId.trim(),
          passwordHash,
          role,
        },
        select: {
          id: true,
          fullName: true,
          loginId: true,
          role: true,
          companyId: true,
          outletId: true,
          isActive: true,
          createdAt: true,
        },
      });

      return res.status(201).json({
        status: "success",
        data: createdStaff,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return res.status(409).json({
          status: "error",
          message: "Login ID already exists in this company",
        });
      }

      return next(error);
    }
  },
);

export default router;
