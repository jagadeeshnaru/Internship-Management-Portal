import {
  Award,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  ClipboardList,
  FileText,
  FileUp,
  FolderLock,
  FolderOpen,
  Inbox,
  LayoutDashboard,
  LineChart,
  Timer,
  UserRound,
  UserCog,
  Users,
  CreditCard
} from "lucide-react";

export const ROLE_GROUPS = {
  student: "Student/Intern",
  mentor: "Mentor/Supervisor",
  "company-admin": "Company Admin",
  admin: "Admin"
};

export const roleBasePath = (role) => {
  if (role === "mentor") return "/mentor";
  if (role === "admin" || role === "company-admin") return "/admin";
  return "/student";
};

export const defaultDashboardPath = (role) => `${roleBasePath(role)}/dashboard`;

export const roleNavItems = {
  student: [
    { label: "My Dashboard", href: "/student/dashboard", icon: LayoutDashboard },
    { label: "Projects", href: "/student/projects", icon: FolderOpen },
    { label: "Assigned Tasks", href: "/student/tasks", icon: ClipboardList },
    { label: "Attendance Log", href: "/student/attendance", icon: Timer },
    { label: "Daily Reports", href: "/student/reports", icon: FileText },
    { label: "Document Vault", href: "/student/document-vault", icon: FolderLock },
    { label: "Meetings", href: "/student/meetings", icon: CalendarDays },
    { label: "My Payments", href: "/student/payments", icon: CreditCard },
    { label: "Profile", href: "/student/profile", icon: UserRound }
  ],
  mentor: [
    { label: "Dashboard", href: "/mentor/dashboard", icon: LayoutDashboard },
    { label: "Projects", href: "/mentor/projects", icon: FolderOpen },
    { label: "Intern Management", href: "/mentor/intern-management", icon: Users },
    { label: "Tasks", href: "/mentor/tasks", icon: ClipboardList },
    { label: "Attendance", href: "/mentor/attendance", icon: Timer },
    { label: "Daily Reports", href: "/mentor/reports", icon: FileText },
    { label: "Performance", href: "/mentor/performance", icon: LineChart },
    { label: "Meetings", href: "/mentor/meetings", icon: CalendarDays },
    { label: "Notifications", href: "/mentor/notifications", icon: Bell },
    { label: "Profile", href: "/mentor/profile", icon: UserRound }
  ],
  admin: [
    { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Projects", href: "/admin/projects", icon: FolderOpen },
    { label: "Intern Management", href: "/admin/intern-management", icon: Users },
    { label: "Mentor Management", href: "/admin/mentor-management", icon: UserCog },
    { label: "Internships", href: "/admin/internships", icon: BriefcaseBusiness },
    { label: "Tasks", href: "/admin/tasks", icon: ClipboardList },
    { label: "Attendance", href: "/admin/attendance", icon: Timer },
    { label: "Daily Reports", href: "/admin/reports", icon: FileText },
    { label: "Performance", href: "/admin/performance", icon: LineChart },
    { label: "Meetings", href: "/admin/meetings", icon: CalendarDays },
    { label: "Certificates", href: "/admin/certificates", icon: Award },
    { label: "Notifications", href: "/admin/notifications", icon: Bell },
    { label: "Inquiries", href: "/admin/inquiries", icon: Inbox },
    { label: "Payments", href: "/admin/payments", icon: CreditCard },
    { label: "Profile", href: "/admin/profile", icon: UserRound }
  ]
};

roleNavItems["company-admin"] = roleNavItems.admin.filter((item) => item.label !== "Mentor Management");

export const navItemsForRole = (role) => roleNavItems[role] || roleNavItems.student;
