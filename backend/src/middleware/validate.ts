import { NextFunction, Request, Response } from "express";
import { ZodSchema } from "zod";
import { badRequest } from "../lib/errors";

export function validate(schema: ZodSchema, source: "body" | "query" | "params" = "body") {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      return next(badRequest("Validation failed", parsed.error.flatten()));
    }
    (req as Request & Record<string, unknown>)[source] = parsed.data;
    next();
  };
}
