import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { allowedExtensions, allowedMimeTypes, env } from "../config/env";
import { badRequest } from "./errors";

let supabase: SupabaseClient | null = null;

function getSupabase() {
  if (!env.supabaseUrl || !env.supabaseServiceKey) return null;
  if (!supabase) {
    supabase = createClient(env.supabaseUrl, env.supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabase;
}

export function usingSupabase() {
  return Boolean(getSupabase());
}

export function validateUpload(file: Express.Multer.File) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!allowedExtensions.includes(ext)) {
    throw badRequest("Unsupported file type. Allowed: PDF, DOCX, XLSX, PPTX, PNG, JPG, TXT");
  }
  if (!allowedMimeTypes.includes(file.mimetype as (typeof allowedMimeTypes)[number]) && file.mimetype !== "image/jpg") {
    throw badRequest("Invalid MIME type for uploaded file");
  }
  if (file.size > env.maxFileSizeBytes) {
    throw badRequest(`File exceeds the ${Math.round(env.maxFileSizeBytes / (1024 * 1024))} MB size limit`);
  }
}

export async function storeFile(file: Express.Multer.File, prefix: string) {
  validateUpload(file);
  const storageKey = `${prefix}/${Date.now()}-${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`;
  const client = getSupabase();
  if (client) {
    const { error } = await client.storage.from(env.supabaseBucket).upload(storageKey, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });
    if (error) throw badRequest(`Storage upload failed: ${error.message}`);
    return storageKey;
  }

  const fullPath = path.join(env.localUploadDir, storageKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, file.buffer);
  return storageKey;
}

export async function deleteStoredFile(storageKey: string) {
  const client = getSupabase();
  if (client) {
    await client.storage.from(env.supabaseBucket).remove([storageKey]);
    return;
  }
  const fullPath = path.join(env.localUploadDir, storageKey);
  await fs.unlink(fullPath).catch(() => undefined);
}

export async function createSignedUrl(storageKey: string, expiresInSeconds = 120) {
  const client = getSupabase();
  if (client) {
    const { data, error } = await client.storage
      .from(env.supabaseBucket)
      .createSignedUrl(storageKey, expiresInSeconds);
    if (error || !data?.signedUrl) throw badRequest("Unable to create a signed download URL");
    return data.signedUrl;
  }

  const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const payload = `${storageKey}:${expires}`;
  const signature = crypto.createHmac("sha256", env.storageSigningSecret).update(payload).digest("hex");
  return `/api/files/local?key=${encodeURIComponent(storageKey)}&expires=${expires}&signature=${signature}`;
}

export function verifyLocalSignature(storageKey: string, expires: number, signature: string) {
  if (expires < Math.floor(Date.now() / 1000)) return false;
  const payload = `${storageKey}:${expires}`;
  const expected = crypto.createHmac("sha256", env.storageSigningSecret).update(payload).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export function localFilePath(storageKey: string) {
  const resolved = path.resolve(env.localUploadDir, storageKey);
  if (!resolved.startsWith(path.resolve(env.localUploadDir))) {
    throw badRequest("Invalid storage key");
  }
  return resolved;
}
