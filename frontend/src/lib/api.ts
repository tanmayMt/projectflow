import axios, { AxiosError, type AxiosRequestConfig } from "axios";

export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

const client = axios.create({
  baseURL: API_URL,
});

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

type ApiOptions = RequestInit & { token?: string };

function parseBody(body: BodyInit | null | undefined) {
  if (body == null) return undefined;
  if (body instanceof FormData || body instanceof Blob || typeof body !== "string") return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

function toAxiosConfig(path: string, options: ApiOptions, responseType: AxiosRequestConfig["responseType"] = "json"): AxiosRequestConfig {
  const headers: Record<string, string> = {
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
  };

  if (options.headers) {
    const extra = new Headers(options.headers);
    extra.forEach((value, key) => {
      headers[key] = value;
    });
  }

  if (!(options.body instanceof FormData) && !headers["Content-Type"] && !headers["content-type"]) {
    headers["Content-Type"] = "application/json";
  }

  return {
    url: path,
    method: (options.method ?? "GET").toLowerCase(),
    data: parseBody(options.body ?? undefined),
    headers,
    responseType,
    signal: options.signal ?? undefined,
  };
}

function throwApiError(error: unknown): never {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ error?: { message?: string; details?: unknown } }>;
    const status = axiosError.response?.status ?? 0;
    const payload = axiosError.response?.data;
    throw new ApiError(payload?.error?.message ?? axiosError.message ?? "Request failed", status, payload?.error?.details);
  }
  throw error;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  try {
    const response = await client.request(toAxiosConfig(path, options));
    const payload = response.data;
    if (payload?.success === false) {
      throw new ApiError(payload?.error?.message ?? "Request failed", response.status, payload?.error?.details);
    }
    return payload.data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (axios.isCancel(error)) throw error;
    throwApiError(error);
  }
}

export async function apiWithMeta<T>(path: string, options: ApiOptions = {}) {
  try {
    const response = await client.request(toAxiosConfig(path, options));
    const payload = response.data as { success?: boolean; data: T; meta?: Record<string, unknown>; error?: { message?: string; details?: unknown } };
    if (!payload || payload.success === false) {
      throw new ApiError(payload?.error?.message ?? "Request failed", response.status, payload?.error?.details);
    }
    return payload as { success: true; data: T; meta?: Record<string, unknown> };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (axios.isCancel(error)) throw error;
    throwApiError(error);
  }
}

export async function download(path: string, token?: string): Promise<Blob> {
  try {
    const response = await client.request<Blob>(toAxiosConfig(path, { method: "GET", token }, "blob"));
    return response.data;
  } catch (error) {
    throwApiError(error);
  }
}
