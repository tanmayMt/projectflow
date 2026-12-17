import { NextFunction, Request, Response } from "express";
import { AccountStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { forbidden, unauthorized } from "../lib/errors";
import { verifyAccessToken, AuthUser } from "../lib/tokens";
import { scheduleReminderCheck } from "../lib/reminders";

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    if (!token) throw unauthorized();

    const decoded = verifyAccessToken(token);
    const [user, session] = await Promise.all([
      prisma.user.findUnique({
        where: { id: decoded.id },
        select: { id: true, email: true, name: true, role: true, status: true },
      }),
      prisma.session.findFirst({
        where: { sessionToken: token, userId: decoded.id, expires: { gt: new Date() } },
        select: { id: true },
      }),
    ]);
    if (!user || !session) throw unauthorized("Session is no longer valid");
    if (user.status !== AccountStatus.ACTIVE) {
      throw forbidden("This account is not active");
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
    };

    scheduleReminderCheck(user.id);
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRoles(...roles: AuthUser["role"][]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };
}
