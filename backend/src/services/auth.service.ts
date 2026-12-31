import { prisma } from "../lib/prisma";
import {
  createSessionToken,
  hashSessionToken,
  verifyPassword,
} from "../lib/auth-crypto";

const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;

export class AuthServiceError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "AuthServiceError";
  }
}

export interface LoginInput {
  companySlug: string;
  loginId: string;
  password: string;
}

export async function loginStaff(input: LoginInput) {
  const company = await prisma.company.findUnique({
    where: { slug: input.companySlug },
    select: { id: true, isActive: true },
  });

  if (!company || !company.isActive) {
    throw new AuthServiceError(401, "Invalid credentials");
  }

  const staff = await prisma.staff.findUnique({
    where: {
      companyId_loginId: {
        companyId: company.id,
        loginId: input.loginId,
      },
    },
    include: {
      outlet: {
        select: {
          id: true,
          name: true,
          isActive: true,
        },
      },
    },
  });

  if (
    !staff ||
    !staff.isActive ||
    (staff.outletId && (!staff.outlet || !staff.outlet.isActive))
  ) {
    throw new AuthServiceError(401, "Invalid credentials");
  }

  const passwordValid = await verifyPassword(
    input.password,
    staff.passwordHash,
  );

  if (!passwordValid) {
    throw new AuthServiceError(401, "Invalid credentials");
  }

  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  const session = await prisma.staffSession.create({
    data: {
      staffId: staff.id,
      tokenHash: hashSessionToken(token),
      expiresAt,
    },
    select: {
      id: true,
      expiresAt: true,
    },
  });

  return {
    token,
    expiresAt: session.expiresAt,
    staff: {
      id: staff.id,
      fullName: staff.fullName,
      loginId: staff.loginId,
      role: staff.role,
      companyId: staff.companyId,
      outletId: staff.outletId,
      outlet: staff.outlet
        ? {
            id: staff.outlet.id,
            name: staff.outlet.name,
          }
        : null,
    },
  };
}
