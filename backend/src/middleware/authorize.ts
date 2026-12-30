import type { RequestHandler } from "express";

import type { AuthContext } from "./authenticate";
import {
  hasPermission,
  type Permission,
} from "../auth/permissions";

export const authorize = (
  permission: Permission,
): RequestHandler => {
  return (req, res, next) => {
    const auth: AuthContext | undefined = req.auth;

    if (!auth) {
      return res.status(401).json({
        status: "error",
        message: "Authentication required",
      });
    }

    if (!hasPermission(auth.role, permission)) {
      return res.status(403).json({
        status: "error",
        message: "You do not have permission to perform this action",
      });
    }

    return next();
  };
};
