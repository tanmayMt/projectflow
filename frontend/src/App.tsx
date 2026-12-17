import { lazy, Suspense, useEffect } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { GuestOnly, RequireAuth } from "@/components/auth/require-auth";
import { AppShell } from "@/components/layout/app-shell";
import { AppLoader } from "@/components/ui/app-loader";
import { ContentLoader } from "@/components/ui/content-loader";

const LoginPage = lazy(() => import("@/app/login/page"));
const RegisterPage = lazy(() => import("@/app/register/page"));
const HomePage = lazy(() => import("@/app/page"));
const DashboardPage = lazy(() => import("@/app/(app)/dashboard/page"));
const ProjectsPage = lazy(() => import("@/app/(app)/projects/page"));
const ProjectDetailPage = lazy(() => import("@/app/(app)/projects/[id]/page"));
const TasksPage = lazy(() => import("@/app/(app)/tasks/page"));
const BoardPage = lazy(() => import("@/app/(app)/board/page"));
const CalendarPage = lazy(() => import("@/app/(app)/calendar/page"));
const TeamPage = lazy(() => import("@/app/(app)/team/page"));
const TeamMemberPage = lazy(() => import("@/app/(app)/team/[id]/page"));
const CommunicationPage = lazy(() => import("@/app/(app)/communication/page"));
const DocumentsPage = lazy(() => import("@/app/(app)/documents/page"));
const ReportsPage = lazy(() => import("@/app/(app)/reports/page"));
const NotificationsPage = lazy(() => import("@/app/(app)/notifications/page"));
const ProfilePage = lazy(() => import("@/app/(app)/profile/page"));
const SettingsPage = lazy(() => import("@/app/(app)/settings/page"));
const AdminUsersPage = lazy(() => import("@/app/(app)/admin/users/page"));
const ActivityLogsPage = lazy(() => import("@/app/(app)/admin/activity/page"));

function WorkspaceLayout() {
  return (
    <RequireAuth>
      <AppShell>
        <Suspense fallback={<ContentLoader />}>
          <Outlet />
        </Suspense>
      </AppShell>
    </RequireAuth>
  );
}

export function App() {
  useEffect(() => {
    document.getElementById("boot-loader")?.remove();
  }, []);

  return (
    <Suspense fallback={<AppLoader />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route
          path="/login"
          element={
            <GuestOnly>
              <LoginPage />
            </GuestOnly>
          }
        />
        <Route
          path="/register"
          element={
            <GuestOnly>
              <RegisterPage />
            </GuestOnly>
          }
        />
        <Route element={<WorkspaceLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/board" element={<BoardPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/team" element={<TeamPage />} />
          <Route path="/team/:id" element={<TeamMemberPage />} />
          <Route path="/communication" element={<CommunicationPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/activity" element={<ActivityLogsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}
