import { describe, expect, it } from "vitest";
import { TaskStatus } from "@prisma/client";
import { isOverdue } from "../src/lib/reminders";

describe("overdue calculation", () => {
  it("does not mark completed tasks as overdue", () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    expect(isOverdue(yesterday, TaskStatus.COMPLETED)).toBe(false);
  });

  it("marks incomplete tasks past the deadline as overdue", () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    expect(isOverdue(yesterday, TaskStatus.IN_PROGRESS)).toBe(true);
    expect(isOverdue(yesterday, TaskStatus.TODO)).toBe(true);
  });

  it("does not mark future deadlines as overdue", () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    expect(isOverdue(tomorrow, TaskStatus.TODO)).toBe(false);
  });
});
