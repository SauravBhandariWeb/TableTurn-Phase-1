import { Prisma } from "@prisma/client";
import { Router } from "express";

import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";

const router = Router();

// GET /api/v1/outlets
// Returns outlets belonging to the authenticated company.
// Outlet-scoped staff can see only their assigned outlet.
router.get(
  "/",
  authenticate,
  authorize("outlet:read"),
  async (req, res, next) => {
    try {
      const auth = req.auth;

      if (!auth) {
        return res.status(401).json({
          status: "error",
          message: "Authentication required",
        });
      }

      const outlets = await prisma.outlet.findMany({
        where: {
          companyId: auth.companyId,
          ...(auth.outletId ? { id: auth.outletId } : {}),
        },
        select: {
          id: true,
          companyId: true,
          name: true,
          code: true,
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
        data: outlets,
      });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/v1/outlets
// Creates an outlet only within the authenticated company.
router.post(
  "/",
  authenticate,
  authorize("outlet:manage"),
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
      const { name, code } = body;

      if (
        typeof name !== "string" ||
        !name.trim() ||
        name.trim().length > 150 ||
        typeof code !== "string" ||
        !code.trim() ||
        code.trim().length > 50
      ) {
        return res.status(400).json({
          status: "error",
          message: "Valid outlet name and code are required",
        });
      }

      const outlet = await prisma.outlet.create({
        data: {
          companyId: auth.companyId,
          name: name.trim(),
          code: code.trim().toUpperCase(),
        },
        select: {
          id: true,
          companyId: true,
          name: true,
          code: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      return res.status(201).json({
        status: "success",
        data: outlet,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return res.status(409).json({
          status: "error",
          message: "Outlet code already exists in this company",
        });
      }

      return next(error);
    }
  },
);

// GET /api/v1/outlets/:outletId
// Returns an outlet only if it belongs to the authenticated company
// and, for outlet-scoped staff, matches their assigned outlet.
router.get(
  "/:outletId",
  authenticate,
  authorize("outlet:read"),
  async (req, res, next) => {
    try {
      const auth = req.auth;

      if (!auth) {
        return res.status(401).json({
          status: "error",
          message: "Authentication required",
        });
      }

      const outlet = await prisma.outlet.findFirst({
        where: {
          id: req.params.outletId,
          companyId: auth.companyId,
          ...(auth.outletId ? { AND: [{ id: auth.outletId }] } : {}),
        },
        select: {
          id: true,
          companyId: true,
          name: true,
          code: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (!outlet) {
        return res.status(404).json({
          status: "error",
          message: "Outlet not found",
        });
      }

      return res.status(200).json({
        status: "success",
        data: outlet,
      });
    } catch (error) {
      return next(error);
    }
  },
);

export default router;
