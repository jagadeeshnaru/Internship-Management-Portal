import { createBrowserRouter, Navigate } from "react-router-dom";
import DashboardLayout from "../layouts/DashboardLayout.jsx";
import ForgotPasswordPage from "../pages/ForgotPasswordPage.jsx";
import LoginPage from "../pages/LoginPage.jsx";
import RegisterPage from "../pages/RegisterPage.jsx";
import DashboardPage from "../pages/DashboardPage.jsx";
import InternshipPage from "../pages/InternshipPage.jsx";
import AttendancePage from "../pages/AttendancePage.jsx";
import CertificatesPage from "../pages/CertificatesPage.jsx";
import DocumentVaultPage from "../pages/DocumentVaultPage.jsx";
import InternManagementPage from "../pages/InternManagementPage.jsx";
import MeetingsPage from "../pages/MeetingsPage.jsx";
import MentorManagementPage from "../pages/MentorManagementPage.jsx";
import NotificationsPage from "../pages/NotificationsPage.jsx";
import PerformancePage from "../pages/PerformancePage.jsx";
import ProfilePage from "../pages/ProfilePage.jsx";
import ReportsPage from "../pages/ReportsPage.jsx";
import ResumeUploadPage from "../pages/ResumeUploadPage.jsx";
import LandingPage from "../pages/LandingPage.jsx";
import SettingsPage from "../pages/SettingsPage.jsx";
import StudentDashboardPage from "../pages/StudentDashboardPage.jsx";
import TasksPage from "../pages/TasksPage.jsx";
import ProjectsPage from "../pages/ProjectsPage.jsx";
import InquiriesPage from "../pages/InquiriesPage.jsx";
import StudentPaymentsPage from "../pages/StudentPaymentsPage.jsx";
import AdminPaymentsPage from "../pages/AdminPaymentsPage.jsx";
import { useAsyncData } from "../hooks/useAsyncData.js";
import { portalService } from "../services/portalService.js";
import ProtectedRoute from "./ProtectedRoute.jsx";
import { defaultDashboardPath } from "./roleAccess.js";

const readStoredJson = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    localStorage.removeItem(key);
    return null;
  }
};

const RoleRedirect = () => {
  const user = readStoredJson("mindmerge_user");
  return <Navigate to={user ? defaultDashboardPath(user.role) : "/login"} replace />;
};

const LandingGate = () => {
  const user = readStoredJson("mindmerge_user");
  const { data: config, loading } = useAsyncData(async () => (await portalService.websiteConfig()).data.config, null);
  const cachedShowLandingPage = readStoredJson("mindmerge_show_landing_page");

  if (user) return <Navigate to={defaultDashboardPath(user.role)} replace />;
  if (loading && cachedShowLandingPage !== null) return cachedShowLandingPage ? <LandingPage /> : <Navigate to="/login" replace />;
  if (loading) return <div className="min-h-screen bg-white dark:bg-slate-950" />;

  localStorage.setItem("mindmerge_show_landing_page", JSON.stringify(Boolean(config?.showLandingPage)));
  return config?.showLandingPage ? <LandingPage /> : <Navigate to="/login" replace />;
};

const router = createBrowserRouter([
  { path: "/", element: <LandingGate /> },
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/dashboard", element: <RoleRedirect /> },
  {
    path: "/student",
    element: (
      <ProtectedRoute roles={["student"]}>
        <DashboardLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/student/dashboard" replace /> },
      { path: "dashboard", element: <DashboardPage /> },
      { path: "profile-details", element: <StudentDashboardPage /> },
      { path: "projects", element: <ProjectsPage /> },
      { path: "payments", element: <StudentPaymentsPage /> },
      { path: "tasks", element: <TasksPage /> },
      { path: "attendance", element: <AttendancePage /> },
      { path: "reports", element: <ReportsPage /> },
      { path: "performance", element: <PerformancePage /> },
      { path: "meetings", element: <MeetingsPage /> },
      { path: "document-vault", element: <DocumentVaultPage /> },
      { path: "notifications", element: <NotificationsPage /> },
      { path: "profile", element: <ProfilePage /> },
      { path: "resume-upload", element: <ResumeUploadPage /> }
    ]
  },
  {
    path: "/mentor",
    element: (
      <ProtectedRoute roles={["mentor"]}>
        <DashboardLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/mentor/dashboard" replace /> },
      { path: "dashboard", element: <DashboardPage /> },
      { path: "intern-management", element: <InternManagementPage /> },
      { path: "projects", element: <ProjectsPage /> },
      { path: "tasks", element: <TasksPage /> },
      { path: "attendance", element: <AttendancePage /> },
      { path: "reports", element: <ReportsPage /> },
      { path: "performance", element: <PerformancePage /> },
      { path: "meetings", element: <MeetingsPage /> },
      { path: "notifications", element: <NotificationsPage /> },
      { path: "profile", element: <ProfilePage /> }
    ]
  },
  {
    path: "/admin",
    element: (
      <ProtectedRoute roles={["admin", "company-admin"]}>
        <DashboardLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/admin/dashboard" replace /> },
      { path: "dashboard", element: <DashboardPage /> },
      { path: "intern-management", element: <InternManagementPage /> },
      { path: "projects", element: <ProjectsPage /> },
      { path: "payments", element: <AdminPaymentsPage /> },
      {
        path: "mentor-management",
        element: (
          <ProtectedRoute roles={["admin"]}>
            <MentorManagementPage />
          </ProtectedRoute>
        )
      },
      { path: "internships", element: <InternshipPage /> },
      { path: "tasks", element: <TasksPage /> },
      { path: "attendance", element: <AttendancePage /> },
      { path: "reports", element: <ReportsPage /> },
      { path: "performance", element: <PerformancePage /> },
      { path: "meetings", element: <MeetingsPage /> },
      { path: "certificates", element: <CertificatesPage /> },
      { path: "notifications", element: <NotificationsPage /> },
      { path: "inquiries", element: <InquiriesPage /> },
      { path: "settings", element: <SettingsPage /> },
      { path: "profile", element: <ProfilePage /> }
    ]
  },
  { path: "*", element: <Navigate to="/login" replace /> }
]);

export default router;

