import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value?: string | Date | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value?: string | Date | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function formatBytes(size?: number) {
  if (!size) return "0 KB";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function initials(name?: string) {
  if (!name) return "?";
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export const statusLabel: Record<string, string> = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  UNDER_REVIEW: "Under Review",
  COMPLETED: "Completed",
  PLANNING: "Planning",
  ON_HOLD: "On Hold",
  CANCELLED: "Cancelled",
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  DEACTIVATED: "Deactivated",
};

export const statusClass: Record<string, string> = {
  TODO: "bg-secondary text-foreground",
  IN_PROGRESS: "bg-[#FFF7ED] text-[#9A3412] dark:bg-[#3A2418] dark:text-[#FDBA74]",
  UNDER_REVIEW: "bg-[#EEF2FF] text-[#3730A3] dark:bg-[#27254A] dark:text-[#C7D2FE]",
  COMPLETED: "bg-[#F0FDF4] text-[#15803D] dark:bg-[#163024] dark:text-[#86EFAC]",
  PLANNING: "bg-secondary text-foreground",
  ON_HOLD: "bg-[#FFFBEB] text-[#B45309] dark:bg-[#3A2C12] dark:text-[#FBBF24]",
  CANCELLED: "bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#3F1D1D] dark:text-[#FCA5A5]",
  ACTIVE: "bg-[#ECFDF5] text-[#065F46] dark:bg-[#163024] dark:text-[#86EFAC]",
  INACTIVE: "bg-secondary text-foreground",
  DEACTIVATED: "bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#3F1D1D] dark:text-[#FCA5A5]",
};

export const priorityClass: Record<string, string> = {
  LOW: "bg-secondary text-foreground",
  MEDIUM: "bg-[#FFFBEB] text-[#B45309] dark:bg-[#3A2C12] dark:text-[#FBBF24]",
  HIGH: "bg-[#FFF7ED] text-[#9A3412] dark:bg-[#3A2418] dark:text-[#FDBA74]",
  URGENT: "bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#3F1D1D] dark:text-[#FCA5A5]",
};

export function roleLabel(role?: string) {
  return role?.replaceAll("_", " ") ?? "—";
}
