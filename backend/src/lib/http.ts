import { Response } from "express";

export function ok<T>(res: Response, data: T, status = 200, meta?: unknown) {
  return res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
}

export function created<T>(res: Response, data: T) {
  return ok(res, data, 201);
}

export function param(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export function pagination(query: Record<string, unknown>, maxPageSize = 100) {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const pageSize = Math.min(maxPageSize, Math.max(1, Number(query.pageSize ?? 20) || 20));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
