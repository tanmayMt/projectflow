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
  TODO: "bg-[#F3F4F6] text-[#374151] dark:bg-[#1F2937] dark:text-[#E5E7EB]",
  IN_PROGRESS: "bg-[#DBEAFE] text-[#1D4ED8] dark:bg-[#1E3A8A] dark:text-[#DBEAFE]",
  UNDER_REVIEW: "bg-[#F3E8FF] text-[#7E22CE] dark:bg-[#581C87] dark:text-[#F3E8FF]",
  COMPLETED: "bg-[#DCFCE7] text-[#166534] dark:bg-[#14532D] dark:text-[#DCFCE7]",
  PLANNING: "bg-[#F3F4F6] text-[#374151] dark:bg-[#1F2937] dark:text-[#E5E7EB]",
  ON_HOLD: "bg-[#FEF3C7] text-[#92400E] dark:bg-[#78350F] dark:text-[#FEF3C7]",
  CANCELLED: "bg-[#FEE2E2] text-[#991B1B] dark:bg-[#7F1D1D] dark:text-[#FEE2E2]",
  ACTIVE: "bg-[#DCFCE7] text-[#166534] dark:bg-[#14532D] dark:text-[#DCFCE7]",
  INACTIVE: "bg-[#F3F4F6] text-[#374151] dark:bg-[#1F2937] dark:text-[#E5E7EB]",
  DEACTIVATED: "bg-[#FEE2E2] text-[#991B1B] dark:bg-[#7F1D1D] dark:text-[#FEE2E2]",
};

export const priorityClass: Record<string, string> = {
  LOW: "bg-[#F3F4F6] text-[#374151] dark:bg-[#1F2937] dark:text-[#E5E7EB]",
  MEDIUM: "bg-[#FEF3C7] text-[#92400E] dark:bg-[#78350F] dark:text-[#FEF3C7]",
  HIGH: "bg-[#FFEDD5] text-[#9A3412] dark:bg-[#7C2D12] dark:text-[#FFEDD5]",
  URGENT: "bg-[#FEE2E2] text-[#991B1B] dark:bg-[#7F1D1D] dark:text-[#FEE2E2]",
};

export function roleLabel(role?: string) {
  return role?.replaceAll("_", " ") ?? "—";
}
