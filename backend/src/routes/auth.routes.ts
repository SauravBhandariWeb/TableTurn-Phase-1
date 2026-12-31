import { Router } from "express";

import { authenticate } from "../middleware/authenticate";
import { prisma } from "../lib/prisma";
import {
  AuthServiceError,
  loginStaff,
} from "../services/auth.service";

const router = Router();

// POST /api/v1/auth/login
router.post("/login", async (req, res, next) => {
  try {
    const body = req.body;

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return res.status(400).json({
        status: "error",
        message: "Invalid request body",
      });
    }

    const { companySlug, loginId, password } = body;

    if (
      typeof companySlug !== "string" ||
      typeof loginId !== "string" ||
      typeof password !== "string" ||
      !companySlug.trim() ||
      !loginId.trim() ||
      !password ||
      companySlug.length > 100 ||
      loginId.length > 254 ||
      password.length > 1024
    ) {
      return res.status(400).json({
        status: "error",
        message: "Valid companySlug, loginId and password are required",
      });
    }

    const result = await loginStaff({
      companySlug: companySlug.trim(),
      loginId: loginId.trim(),
      password,
    });

    return res.status(200).json({
      status: "success",
      data: result,
    });
  } catch (error) {
    if (error instanceof AuthServiceError) {
      return res.status(error.statusCode).json({
        status: "error",
        message: error.message,
      });
    }

    return next(error);
  }
});

// GET /api/v1/auth/me
router.get("/me", authenticate, (req, res) => {
  if (!req.auth) {
    return res.status(401).json({
      status: "error",
      message: "Authentication required",
    });
  }

  return res.status(200).json({
    status: "success",
    data: {
      staffId: req.auth.staffId,
      loginId: req.auth.loginId,
      role: req.auth.role,
      companyId: req.auth.companyId,
      outletId: req.auth.outletId,
    },
  });
});

// POST /api/v1/auth/logout
router.post("/logout", authenticate, async (req, res, next) => {
  try {
    if (!req.auth) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    await prisma.staffSession.updateMany({
      where: {
        id: req.auth.sessionId,
        staffId: req.auth.staffId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return res.status(200).json({
      status: "success",
      message: "Logged out successfully",
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
