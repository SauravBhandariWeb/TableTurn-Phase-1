import { Router } from "express";

import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/authenticate";
import { authorize } from "../middleware/authorize";

const router = Router();

// GET /api/v1/outlets/:outletId
// Always scope the lookup to the authenticated company.
// Outlet-scoped staff can only access their assigned outlet.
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
          ...(auth.outletId
            ? {
                AND: [{ id: auth.outletId }],
              }
            : {}),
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
