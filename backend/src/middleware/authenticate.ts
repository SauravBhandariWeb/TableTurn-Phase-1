import type { StaffRole } from "@prisma/client";
import type { Request, RequestHandler, Response } from "express";

import { prisma } from "../lib/prisma";
import { hashSessionToken } from "../lib/auth-crypto";

export interface AuthContext {
  staffId: string;
  sessionId: string;
  companyId: string;
  outletId: string | null;
  role: StaffRole;
  loginId: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

function unauthorized(res: Response): void {
  res.status(401).json({
    status: "error",
    error: "Authentication required",
  });
}

export const authenticate: RequestHandler = (req, res, next) => {
  void (async () => {
    const authorization = req.header("authorization");

    const match = /^Bearer\s+([A-Za-z0-9_-]{43})$/.exec(
      authorization ?? "",
    );

    if (!match) {
      unauthorized(res);
      return;
    }

    const tokenHash = hashSessionToken(match[1]);

    const session = await prisma.staffSession.findUnique({
      where: { tokenHash },
      include: {
        staff: {
          include: {
            company: {
              select: {
                id: true,
                isActive: true,
              },
            },
            outlet: {
              select: {
                id: true,
                name: true,
                isActive: true,
              },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= Date.now() ||
      !session.staff.isActive ||
      !session.staff.company.isActive ||
      (session.staff.outletId !== null &&
        (!session.staff.outlet || !session.staff.outlet.isActive))
    ) {
      unauthorized(res);
      return;
    }

    req.auth = {
      staffId: session.staff.id,
      sessionId: session.id,
      companyId: session.staff.companyId,
      outletId: session.staff.outletId,
      role: session.staff.role,
      loginId: session.staff.loginId,
    };

    next();
  })().catch(next);
};
