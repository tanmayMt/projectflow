import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { AccountStatus, ActivityAction, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { created, ok } from "../lib/http";
import { badRequest, forbidden, unauthorized } from "../lib/errors";
import { signAccessToken } from "../lib/tokens";
import { sanitizeText } from "../lib/sanitize";
import { validate } from "../middleware/validate";
import { requireAuth } from "../middleware/auth";
import { logActivity } from "../lib/activity";

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(72),
  designation: z.string().max(80).optional(),
  department: z.string().max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(72),
});

function publicUser(user: {
  id: string;
  email: string;
  name: string;
  image: string | null;
  role: Role;
  designation: string | null;
  department: string | null;
  status: AccountStatus;
  joinedAt: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
    role: user.role,
    designation: user.designation,
    department: user.department,
    status: user.status,
    joinedAt: user.joinedAt,
  };
}

export const authRouter = Router();

authRouter.post("/register", validate(registerSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof registerSchema>;
    const email = body.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw badRequest("An account with this email already exists");

    const passwordHash = await bcrypt.hash(body.password, 12);
    const user = await prisma.user.create({
      data: {
        email,
        name: sanitizeText(body.name),
        passwordHash,
        role: Role.TEAM_MEMBER,
        designation: body.designation ? sanitizeText(body.designation) : "Team Member",
        department: body.department ? sanitizeText(body.department) : "General",
      },
    });

    await prisma.account.create({
      data: {
        userId: user.id,
        type: "credentials",
        provider: "credentials",
        providerAccountId: user.id,
      },
    });

    await logActivity({
      actorId: user.id,
      action: ActivityAction.USER_CREATED,
      entityType: "User",
      entityId: user.id,
      summary: `${user.name} registered a new account`,
    });

    const token = signAccessToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
    });

    return created(res, {
      token,
      user: publicUser(user),
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/login", validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user) throw unauthorized("Invalid email or password");
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw unauthorized("Invalid email or password");
    if (user.status !== AccountStatus.ACTIVE) throw forbidden("This account is inactive. Contact an administrator.");

    const token = signAccessToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
    });

    await prisma.session.create({
      data: {
        sessionToken: token,
        userId: user.id,
        expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return ok(res, { token, user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/logout", requireAuth, async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    if (token) {
      await prisma.session.deleteMany({ where: { sessionToken: token } });
    }
    return ok(res, { loggedOut: true });
  } catch (error) {
    next(error);
  }
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw unauthorized();
    return ok(res, publicUser(user));
  } catch (error) {
    next(error);
  }
});

authRouter.post("/sessions/revoke-others", requireAuth, async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    const result = await prisma.session.deleteMany({
      where: { userId: req.user!.id, ...(token ? { sessionToken: { not: token } } : {}) },
    });
    return ok(res, { revoked: result.count });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/change-password", requireAuth, validate(passwordSchema), async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body as z.infer<typeof passwordSchema>;
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw unauthorized();
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw badRequest("Current password is incorrect");
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    await logActivity({
      actorId: user.id,
      action: ActivityAction.PASSWORD_CHANGED,
      entityType: "User",
      entityId: user.id,
      summary: `${user.name} changed their password`,
    });
    return ok(res, { changed: true });
  } catch (error) {
    next(error);
  }
});
