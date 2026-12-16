export function sanitizeText(value: string): string {
  return value
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<\/?[^>]+(>|$)/g, "")
    .trim();
}

export function sanitizeOptional(value?: string | null): string | undefined {
  if (value == null) return undefined;
  const cleaned = sanitizeText(value);
  return cleaned.length ? cleaned : undefined;
}
