import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { GuestOnly, RequireAuth } from "@/components/auth/require-auth";
import { AppShell } from "@/components/layout/app-shell";
import LoginPage from "@/app/login/page";
import RegisterPage from "@/app/register/page";
import HomePage from "@/app/page";
import DashboardPage from "@/app/(app)/dashboard/page";
import ProjectsPage from "@/app/(app)/projects/page";
import ProjectDetailPage from "@/app/(app)/projects/[id]/page";
import TasksPage from "@/app/(app)/tasks/page";
import BoardPage from "@/app/(app)/board/page";
import CalendarPage from "@/app/(app)/calendar/page";
import TeamPage from "@/app/(app)/team/page";
import TeamMemberPage from "@/app/(app)/team/[id]/page";
import CommunicationPage from "@/app/(app)/communication/page";
import DocumentsPage from "@/app/(app)/documents/page";
import ReportsPage from "@/app/(app)/reports/page";
import NotificationsPage from "@/app/(app)/notifications/page";
import ProfilePage from "@/app/(app)/profile/page";
import SettingsPage from "@/app/(app)/settings/page";
import AdminUsersPage from "@/app/(app)/admin/users/page";
import ActivityLogsPage from "@/app/(app)/admin/activity/page";

function WorkspaceLayout() {
  return (
    <RequireAuth>
      <AppShell>
        <Outlet />
      </AppShell>
    </RequireAuth>
  );
}

export function App() {
  return (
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
  );
}
