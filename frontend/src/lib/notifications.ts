export type AppNotification = {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  type?: string;
  href?: string | null;
  taskId?: string | null;
  projectId?: string | null;
};

export function notificationHref(note: Pick<AppNotification, "href" | "taskId" | "projectId">) {
  if (note.href) return note.href;
  if (note.taskId) return `/tasks?task=${note.taskId}`;
  if (note.projectId) return `/projects/${note.projectId}`;
  return "/notifications";
}
