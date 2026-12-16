import { Router } from "express";
import fs from "fs";
import { localFilePath, verifyLocalSignature } from "../lib/storage";
import { badRequest, forbidden } from "../lib/errors";

export const filesRouter = Router();

filesRouter.get("/local", (req, res, next) => {
  try {
    const key = String(req.query.key ?? "");
    const expires = Number(req.query.expires ?? 0);
    const signature = String(req.query.signature ?? "");
    if (!key || !expires || !signature) throw badRequest("Invalid download request");
    if (!verifyLocalSignature(key, expires, signature)) throw forbidden("Download link is invalid or expired");
    const filePath = localFilePath(key);
    if (!fs.existsSync(filePath)) throw badRequest("File is no longer available");
    return res.sendFile(filePath);
  } catch (error) {
    next(error);
  }
});
